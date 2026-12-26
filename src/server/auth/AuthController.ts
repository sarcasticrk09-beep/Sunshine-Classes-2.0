import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { createClient } from '@supabase/supabase-js';
import {
  AuthenticatedRequest,
  JWT_SECRET,
  setSessionCookie,
  clearSessionCookie,
} from './AuthMiddleware';
import { PasswordService } from './PasswordService';
import { AuditLogger } from './AuditLogger';
import { EmailService, isSmtpConfigured } from '../notifications/EmailService';
import {
  serverSupabase,
  isServerSupabaseConfigured,
  memoryStore,
} from '../shared/db';
import { SEED_USERS, SEED_STUDENTS } from '../../data';
import {
  classifyIdentifier,
  validateEmail,
  validateLoginIdentifier,
  validatePassword,
  validatePhone,
  validateUsername,
  suggestUsername,
  normalizeEmail,
  normalizePhone,
} from '../../utils/authValidation';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000;
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const SESSION_TTL_REMEMBER_SECONDS = 30 * 24 * 60 * 60;

const GENERIC_INVALID_LOGIN_MSG = 'Invalid login ID or password.';
const GENERIC_RECOVERY_MSG =
  'If an account matches those details, a password recovery link has been sent to its registered email address.';

interface LoginAttemptState {
  count: number;
  firstAttemptAt: number;
  lockedUntil: number;
}

function getRecoverySupabaseClient() {
  const isStaging = process.env.APP_ENV === 'staging';
  const url = isStaging
    ? process.env.STAGING_SUPABASE_URL || ''
    : process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
  const anonKey = isStaging
    ? process.env.STAGING_SUPABASE_ANON_KEY || ''
    : process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';
  if (!url || !anonKey || url.includes('placeholder') || anonKey.includes('placeholder')) {
    return null;
  }
  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

function getSafeRedirectUrl(req: Request, rawRedirect?: string): string {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const proto = forwardedProto || req.protocol || 'https';
  const forwardedHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
  const host = forwardedHost || String(req.headers.host || 'localhost:3000');
  const fallbackUrl = `${proto}://${host}/reset-password`;

  if (!rawRedirect || typeof rawRedirect !== 'string') {
    return fallbackUrl;
  }

  try {
    const parsed = new URL(rawRedirect);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return fallbackUrl;
    }

    const allowedHosts = new Set<string>([
      'sunshineclasses.net',
      'www.sunshineclasses.net',
    ]);
    // Allow current request host only for AI Studio preview or local dev
    if (
      host.toLowerCase().startsWith('localhost') ||
      host.toLowerCase().startsWith('127.0.0.1') ||
      host.toLowerCase().endsWith('.run.app')
    ) {
      allowedHosts.add(host.toLowerCase());
    }
    for (const candidateUrl of [process.env.APP_URL, process.env.PUBLIC_APP_URL, process.env.VITE_SITE_URL]) {
      if (candidateUrl) {
        try {
          allowedHosts.add(new URL(candidateUrl).host.toLowerCase());
        } catch {
          // Ignore malformed URL
        }
      }
    }

    if (!allowedHosts.has(parsed.host.toLowerCase())) {
      return fallbackUrl;
    }

    const allowedResetPaths = new Set([
      '/reset-password',
      '/student/reset-password',
      '/admin/reset-password',
    ]);
    parsed.pathname = allowedResetPaths.has(parsed.pathname)
      ? parsed.pathname
      : '/reset-password';
    parsed.search = '';
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return fallbackUrl;
  }
}

function sanitizeRole(role: string | undefined): string {
  const upper = String(role || 'STUDENT').trim().toUpperCase().replace('-', '_');
  if (upper === 'RECEPTION') return 'RECEPTIONIST';
  if (upper === 'FACULTY' || upper === 'INSTRUCTOR') return 'TEACHER';
  if (
    ['SUPER_ADMIN', 'ADMIN', 'FOUNDER', 'CO_FOUNDER', 'ACCOUNTANT', 'COUNSELLOR', 'RECEPTIONIST', 'TEACHER', 'STUDENT'].includes(upper)
  ) {
    return upper;
  }
  return 'STUDENT';
}

function getMemoryUsers(): any[] {
  if (!memoryStore?.users) return [];
  return Array.isArray(memoryStore.users)
    ? memoryStore.users
    : Object.values(memoryStore.users);
}

function getMemoryStudents(): any[] {
  if (!memoryStore?.students) return [];
  return Array.isArray(memoryStore.students)
    ? memoryStore.students
    : Object.values(memoryStore.students);
}

export class AuthController {
  private static loginAttempts = new Map<string, LoginAttemptState>();

  private static getAttemptKey(req: Request, identifier: string): string {
    const ip = String(req.ip || req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
    return `${ip}:${identifier.toLowerCase()}`;
  }

  private static checkLockout(key: string): { locked: boolean; retryAfterSeconds: number } {
    const state = this.loginAttempts.get(key);
    if (!state) return { locked: false, retryAfterSeconds: 0 };
    const now = Date.now();
    if (state.lockedUntil > now) {
      return {
        locked: true,
        retryAfterSeconds: Math.max(1, Math.ceil((state.lockedUntil - now) / 1000)),
      };
    }
    if (now - state.firstAttemptAt > LOCKOUT_WINDOW_MS) {
      this.loginAttempts.delete(key);
    }
    return { locked: false, retryAfterSeconds: 0 };
  }

  private static recordFailedAttempt(key: string): { locked: boolean; retryAfterSeconds: number; remaining: number } {
    const now = Date.now();
    const existing = this.loginAttempts.get(key);
    if (!existing || now - existing.firstAttemptAt > LOCKOUT_WINDOW_MS) {
      this.loginAttempts.set(key, { count: 1, firstAttemptAt: now, lockedUntil: 0 });
      return { locked: false, retryAfterSeconds: 0, remaining: MAX_FAILED_ATTEMPTS - 1 };
    }
    existing.count += 1;
    if (existing.count >= MAX_FAILED_ATTEMPTS) {
      existing.lockedUntil = now + LOCKOUT_WINDOW_MS;
      return {
        locked: true,
        retryAfterSeconds: Math.ceil(LOCKOUT_WINDOW_MS / 1000),
        remaining: 0,
      };
    }
    return {
      locked: false,
      retryAfterSeconds: 0,
      remaining: Math.max(0, MAX_FAILED_ATTEMPTS - existing.count),
    };
  }

  private static clearFailedAttempts(key: string): void {
    this.loginAttempts.delete(key);
  }

  private static extractClientMeta(req: Request): { ipAddress: string; deviceInfo: string } {
    const rawIp = String(req.ip || req.headers['x-forwarded-for'] || 'unknown').split(',')[0].trim();
    const rawUa = String(req.headers['user-agent'] || 'unknown').trim();
    return {
      ipAddress: rawIp.slice(0, 45) || 'unknown',
      deviceInfo: rawUa.slice(0, 200) || 'unknown',
    };
  }

  private static maskIdentifierForLog(raw: string, kind: string): string {
    const clean = String(raw || '').trim();
    if (!clean) return 'empty';
    if (kind === 'email') {
      const at = clean.indexOf('@');
      if (at <= 1) return '***';
      return `${clean[0]}***${clean.slice(at)}`;
    }
    if (kind === 'phone') {
      const digits = clean.replace(/\D/g, '');
      return digits.length >= 4 ? `******${digits.slice(-4)}` : '******';
    }
    return clean.replace(/[\r\n\t]+/g, ' ').slice(0, 32);
  }

  private static async recordLastLogin(userId: string, username?: string): Promise<void> {
    const nowIso = new Date().toISOString();
    if (memoryStore?.users && !Array.isArray(memoryStore.users) && memoryStore.users[userId]) {
      memoryStore.users[userId].lastLogin = nowIso;
      memoryStore.users[userId].last_login = nowIso;
      memoryStore.users[userId].updatedAt = nowIso;
    }

    try {
      const usersFile = path.join(process.cwd(), 'data_private', 'data_store', 'users.json');
      if (fs.existsSync(usersFile)) {
        const raw = JSON.parse(fs.readFileSync(usersFile, 'utf-8'));
        const items: any[] = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
        let changed = false;
        for (const u of items) {
          if (
            u &&
            (String(u.id) === String(userId) ||
              (username && String(u.username || '').toLowerCase() === username.toLowerCase()))
          ) {
            u.lastLogin = nowIso;
            u.updatedAt = nowIso;
            changed = true;
          }
        }
        if (changed) {
          const tmpPath = `${usersFile}.${process.pid}.${Date.now()}.tmp`;
          const payload = Array.isArray(raw) ? items : { ...raw, items };
          fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf-8');
          fs.renameSync(tmpPath, usersFile);
        }
      }
    } catch {
      // Non-blocking private store update
    }

    if (isServerSupabaseConfigured) {
      try {
        await serverSupabase
          .from('users')
          .update({ last_login: nowIso, updated_at: nowIso })
          .eq('id', userId);
      } catch {
        // Non-blocking Supabase update
      }
    }
  }

  /**
   * Resolves a user account safely using parameterized single-field queries.
   * Supports Roll Number, Email, 10-digit Mobile, and Username.
   */
  private static async findAccountByIdentifier(rawIdentifier: string): Promise<{
    user: any | null;
    source: 'supabase' | 'memory' | 'seed' | null;
  }> {
    const { kind, value } = classifyIdentifier(rawIdentifier);
    if (kind === 'empty' || !value) return { user: null, source: null };

    // 1. Supabase parameterized lookups
    if (isServerSupabaseConfigured) {
      try {
        if (kind === 'email') {
          const { data } = await serverSupabase
            .from('users')
            .select('*')
            .ilike('email', value)
            .maybeSingle();
          if (data) return { user: data, source: 'supabase' };

          const { data: student } = await serverSupabase
            .from('students')
            .select('*')
            .ilike('email', value)
            .maybeSingle();
          if (student) {
            return { user: await this.resolveUserForStudent(student), source: 'supabase' };
          }
        } else if (kind === 'phone') {
          const { data: byPhone } = await serverSupabase
            .from('users')
            .select('*')
            .eq('phone', value)
            .maybeSingle();
          if (byPhone) return { user: byPhone, source: 'supabase' };

          const { data: studentByMobile } = await serverSupabase
            .from('students')
            .select('*')
            .eq('mobile', value)
            .maybeSingle();
          if (studentByMobile) {
            return { user: await this.resolveUserForStudent(studentByMobile), source: 'supabase' };
          }

          const { data: studentByParent } = await serverSupabase
            .from('students')
            .select('*')
            .eq('parent_mobile', value)
            .maybeSingle();
          if (studentByParent) {
            return { user: await this.resolveUserForStudent(studentByParent), source: 'supabase' };
          }
        } else if (kind === 'roll') {
          const { data: studentByRoll } = await serverSupabase
            .from('students')
            .select('*')
            .ilike('roll_no', value)
            .maybeSingle();
          if (studentByRoll) {
            return { user: await this.resolveUserForStudent(studentByRoll), source: 'supabase' };
          }

          const { data: userByUsername } = await serverSupabase
            .from('users')
            .select('*')
            .ilike('username', value)
            .maybeSingle();
          if (userByUsername) return { user: userByUsername, source: 'supabase' };
        } else {
          const { data: userByUsername } = await serverSupabase
            .from('users')
            .select('*')
            .ilike('username', value)
            .maybeSingle();
          if (userByUsername) return { user: userByUsername, source: 'supabase' };

          const { data: studentByRoll } = await serverSupabase
            .from('students')
            .select('*')
            .ilike('roll_no', value)
            .maybeSingle();
          if (studentByRoll) {
            return { user: await this.resolveUserForStudent(studentByRoll), source: 'supabase' };
          }
        }
      } catch {
        // Fall through to local store lookups when Supabase is unreachable
      }
    }

    // 2. In-memory users/students lookup
    const memUsers = getMemoryUsers();
    const matchedMemUser = memUsers.find((u: any) => {
      if (!u) return false;
      if (kind === 'email') return normalizeEmail(u.email) === value;
      if (kind === 'phone') return normalizePhone(u.phone || '') === value;
      return String(u.username || '').toLowerCase() === value.toLowerCase();
    });
    if (matchedMemUser) return { user: matchedMemUser, source: 'memory' };

    const memStudents = getMemoryStudents();
    const matchedMemStudent = memStudents.find((s: any) => {
      if (!s) return false;
      if (kind === 'email') return normalizeEmail(s.email) === value;
      if (kind === 'phone') {
        return normalizePhone(s.mobile || '') === value || normalizePhone(s.parentMobile || s.parent_mobile || '') === value;
      }
      return String(s.rollNo || s.roll_no || '').toUpperCase() === value.toUpperCase();
    });
    if (matchedMemStudent) {
      const linkedId = matchedMemStudent.userId || matchedMemStudent.user_id;
      const linkedUser = linkedId ? memoryStore.users?.[linkedId] : null;
      if (linkedUser) return { user: linkedUser, source: 'memory' };
      return {
        user: {
          id: linkedId || matchedMemStudent.id,
          username: matchedMemStudent.rollNo || matchedMemStudent.roll_no || value,
          name: matchedMemStudent.name,
          email: matchedMemStudent.email || '',
          phone: matchedMemStudent.mobile || matchedMemStudent.parentMobile || '',
          role: 'STUDENT',
          password_hash: matchedMemStudent.passwordHash || matchedMemStudent.password_hash || '',
        },
        source: 'memory',
      };
    }

    // 3. Seed users/students fallback (only honors bcrypt hashes — no plaintext bypasses)
    const matchedSeedUser = SEED_USERS.find((u: any) => {
      if (kind === 'email') return normalizeEmail(u.email) === value;
      if (kind === 'phone') return normalizePhone(u.phone || '') === value;
      return String(u.username || '').toLowerCase() === value.toLowerCase();
    });
    if (matchedSeedUser) return { user: matchedSeedUser, source: 'seed' };

    const matchedSeedStudent = SEED_STUDENTS.find((s: any) => {
      if (kind === 'email') return normalizeEmail(s.email) === value;
      if (kind === 'phone') {
        return normalizePhone(s.mobile || '') === value || normalizePhone(s.parentMobile || '') === value;
      }
      return String(s.rollNo || '').toUpperCase() === value.toUpperCase();
    });
    if (matchedSeedStudent) {
      return {
        user: {
          id: matchedSeedStudent.userId || matchedSeedStudent.id,
          username: matchedSeedStudent.rollNo,
          name: matchedSeedStudent.name,
          email: matchedSeedStudent.email || '',
          phone: matchedSeedStudent.mobile || '',
          role: 'STUDENT',
          password_hash: (matchedSeedStudent as any).passwordHash || '',
        },
        source: 'seed',
      };
    }

    return { user: null, source: null };
  }

  private static async resolveUserForStudent(student: any): Promise<any> {
    const linkedId = student.user_id || student.userId;
    if (linkedId && isServerSupabaseConfigured) {
      const { data: u } = await serverSupabase
        .from('users')
        .select('*')
        .eq('id', linkedId)
        .maybeSingle();
      if (u) return u;
    }
    return {
      id: linkedId || student.id,
      username: student.roll_no || student.rollNo || '',
      name: student.name,
      email: student.email || '',
      phone: student.mobile || student.parent_mobile || '',
      role: 'STUDENT',
      password_hash: student.password_hash || student.passwordHash || '',
      force_password_change: Boolean(student.force_password_change || student.forcePasswordChange),
    };
  }

  private static matchesLegacySha256(candidatePassword: string, storedValue: unknown): boolean {
    if (typeof storedValue !== 'string' || !storedValue.startsWith('sha256_')) return false;
    const expected = 'sha256_' + crypto.createHash('sha256').update(candidatePassword).digest('hex');
    const a = Buffer.from(storedValue);
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  private static async verifyPasswordAgainstAccount(
    user: any,
    candidatePassword: string
  ): Promise<{ matched: boolean; syncHash?: string }> {
    const storedHash = user.password_hash || user.passwordHash || '';

    // 1. Strict bcrypt comparison against stored password_hash / passwordHash
    if (storedHash && PasswordService.isBcryptHash(storedHash)) {
      const ok = await PasswordService.comparePassword(candidatePassword, storedHash);
      if (ok) return { matched: true };
    }

    // 2. Check bcrypt hash hydrated from private server store (covers records whose DB row lacks a bcrypt hash yet)
    const memUser =
      (user.id && memoryStore?.users && !Array.isArray(memoryStore.users) ? memoryStore.users[user.id] : null) ||
      (user.username
        ? getMemoryUsers().find(
            (u: any) => String(u?.username || '').toLowerCase() === String(user.username).toLowerCase()
          )
        : null);
    const memHash = memUser?.password_hash || memUser?.passwordHash || '';
    if (memHash && memHash !== storedHash && PasswordService.isBcryptHash(memHash)) {
      const ok = await PasswordService.comparePassword(candidatePassword, memHash);
      if (ok) return { matched: true, syncHash: memHash };
    }

    // 3. One-time safe cryptographic upgrade for legacy sha256_ hashes created by older versions
    const legacyHash = [user.password_hash, user.passwordHash, user.password].find(
      (v) => typeof v === 'string' && v.startsWith('sha256_')
    );
    if (legacyHash && AuthController.matchesLegacySha256(candidatePassword, legacyHash)) {
      const upgradedHash = await PasswordService.hashPassword(candidatePassword);
      return { matched: true, syncHash: upgradedHash };
    }

    // 4. Verify directly with Supabase Auth (handles passwords updated via email recovery link)
    const userEmail = normalizeEmail(user.email || '');
    if (userEmail && isServerSupabaseConfigured) {
      const authClient = getRecoverySupabaseClient();
      if (authClient) {
        try {
          const { data, error } = await authClient.auth.signInWithPassword({
            email: userEmail,
            password: candidatePassword,
          });
          if (!error && data?.user) {
            const newHash = await PasswordService.hashPassword(candidatePassword);
            return { matched: true, syncHash: newHash };
          }
        } catch {
          // Fall through to reject
        }
      }
    }

    return { matched: false };
  }

  private static async persistPasswordHash(
    userId: string,
    username: string | undefined,
    password: string,
    passwordHash: string,
    options: { forceChange?: boolean; syncSupabaseAuth?: boolean } = {}
  ): Promise<void> {
    const forceChange = options.forceChange ?? false;
    const nowIso = new Date().toISOString();

    // Update memoryStore safely (Record<string, any>)
    if (memoryStore?.users && !Array.isArray(memoryStore.users)) {
      if (memoryStore.users[userId]) {
        memoryStore.users[userId].password_hash = passwordHash;
        memoryStore.users[userId].passwordHash = passwordHash;
        memoryStore.users[userId].force_password_change = forceChange;
        memoryStore.users[userId].forcePasswordChange = forceChange;
        memoryStore.users[userId].must_change_password = forceChange;
        memoryStore.users[userId].mustChangePassword = forceChange;
        memoryStore.users[userId].updated_at = nowIso;
        delete memoryStore.users[userId].password;
      }
    }

    // Persist updated bcrypt hash to private server users store so updates survive restarts
    try {
      const usersFile = path.join(process.cwd(), 'data_private', 'data_store', 'users.json');
      if (fs.existsSync(usersFile)) {
        const raw = JSON.parse(fs.readFileSync(usersFile, 'utf-8'));
        const items: any[] = Array.isArray(raw) ? raw : Array.isArray(raw?.items) ? raw.items : [];
        let changed = false;
        for (const u of items) {
          if (
            u &&
            (String(u.id) === String(userId) ||
              (username && String(u.username || '').toLowerCase() === username.toLowerCase()))
          ) {
            u.password_hash = passwordHash;
            u.passwordHash = passwordHash;
            u.force_password_change = forceChange;
            u.forcePasswordChange = forceChange;
            u.must_change_password = forceChange;
            u.mustChangePassword = forceChange;
            u.updatedAt = nowIso;
            delete u.password;
            changed = true;
          }
        }
        if (changed) {
          const tmpPath = `${usersFile}.${process.pid}.${Date.now()}.tmp`;
          const payload = Array.isArray(raw) ? items : { ...raw, items };
          fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf-8');
          fs.renameSync(tmpPath, usersFile);
        }
      }
    } catch {
      // Non-blocking private store persistence
    }

    const seedUser = SEED_USERS.find(
      (u) => u.id === userId || (username && u.username?.toLowerCase() === username.toLowerCase())
    );
    if (seedUser) {
      (seedUser as any).passwordHash = passwordHash;
      (seedUser as any).forcePasswordChange = forceChange;
      (seedUser as any).mustChangePassword = forceChange;
    }

    if (isServerSupabaseConfigured) {
      try {
        await serverSupabase
          .from('users')
          .update({
            password_hash: passwordHash,
            force_password_change: forceChange,
            must_change_password: forceChange,
            updated_at: nowIso,
          })
          .eq('id', userId);
      } catch (e: any) {
        console.warn('[AuthController] Supabase users password update skipped:', e?.message);
      }

      if (options.syncSupabaseAuth && serverSupabase?.auth?.admin) {
        try {
          await serverSupabase.auth.admin.updateUserById(userId, { password });
        } catch (e: any) {
          console.warn('[AuthController] Supabase Auth admin password sync skipped:', e?.message);
        }
      }
    }
  }

  private static issueSignedToken(user: any, rememberMe: boolean): { token: string; payload: any; maxAge: number } {
    const role = sanitizeRole(user.role);
    const forceChange = Boolean(
      user.force_password_change ||
        user.forcePasswordChange ||
        user.must_change_password ||
        user.mustChangePassword
    );
    const maxAge = rememberMe ? SESSION_TTL_REMEMBER_SECONDS : SESSION_TTL_SECONDS;
    const payload = {
      sub: user.id || user.uid,
      uid: user.id || user.uid,
      id: user.id || user.uid,
      username: user.username || '',
      email: user.email || '',
      phone: user.phone || '',
      role,
      name: user.name || 'User',
      forcePasswordChange: forceChange,
      mustChangePassword: forceChange,
    };

    const token = jwt.sign(payload, JWT_SECRET, { expiresIn: maxAge });
    return { token, payload, maxAge };
  }

  public static async login(req: Request, res: Response) {
    try {
      const { username, email, identifier: rawId, password, rememberMe } = req.body || {};
      const inputIdentifier = String(rawId || username || email || '');
      const parsedId = validateLoginIdentifier(inputIdentifier);

      if (!parsedId.valid || !password || typeof password !== 'string') {
        return res.status(400).json({
          success: false,
          error: parsedId.error || 'Login ID and password are required.',
        });
      }

      const clientMeta = AuthController.extractClientMeta(req);
      const maskedId = AuthController.maskIdentifierForLog(parsedId.value, parsedId.kind);
      const attemptKey = AuthController.getAttemptKey(req, parsedId.value);
      const lockout = AuthController.checkLockout(attemptKey);
      if (lockout.locked) {
        void AuditLogger.log(
          'AUTH_LOGIN_LOCKED',
          maskedId,
          `Blocked sign-in during active lockout (${parsedId.kind}).`,
          'FAILURE',
          undefined,
          { performedBy: maskedId, ...clientMeta }
        );
        return res.status(429).json({
          success: false,
          code: 'ACCOUNT_TEMPORARILY_LOCKED',
          retryAfterSeconds: lockout.retryAfterSeconds,
          error: `Too many failed sign-in attempts. Please wait ${Math.ceil(lockout.retryAfterSeconds / 60)} minute(s) and try again.`,
        });
      }

      const { user: matchedUser } = await AuthController.findAccountByIdentifier(parsedId.value);
      if (!matchedUser) {
        const fail = AuthController.recordFailedAttempt(attemptKey);
        void AuditLogger.log(
          fail.locked ? 'AUTH_ACCOUNT_LOCKOUT' : 'AUTH_LOGIN_FAILURE',
          maskedId,
          `Sign-in failed (${parsedId.kind}, unmatched identifier).`,
          'FAILURE',
          undefined,
          { performedBy: maskedId, ...clientMeta }
        );
        return res.status(401).json({
          success: false,
          error: GENERIC_INVALID_LOGIN_MSG,
        });
      }

      if (matchedUser.is_locked || String(matchedUser.status || '').toUpperCase() === 'LOCKED') {
        void AuditLogger.log(
          'AUTH_LOGIN_LOCKED',
          String(matchedUser.username || maskedId),
          `Blocked sign-in on locked account (${sanitizeRole(matchedUser.role)}).`,
          'FAILURE',
          String(matchedUser.id || ''),
          { performedBy: String(matchedUser.username || maskedId), ...clientMeta }
        );
        return res.status(403).json({
          success: false,
          code: 'ACCOUNT_LOCKED',
          error: 'This account is locked. Please contact the Sunshine Classes administrator.',
        });
      }

      const { matched, syncHash } = await AuthController.verifyPasswordAgainstAccount(
        matchedUser,
        password
      );

      if (!matched) {
        const fail = AuthController.recordFailedAttempt(attemptKey);
        void AuditLogger.log(
          fail.locked ? 'AUTH_ACCOUNT_LOCKOUT' : 'AUTH_LOGIN_FAILURE',
          String(matchedUser.username || maskedId),
          fail.locked
            ? `Account temporarily locked after ${MAX_FAILED_ATTEMPTS} failed sign-in attempts (${sanitizeRole(matchedUser.role)}).`
            : `Invalid password attempt (${sanitizeRole(matchedUser.role)}, ${fail.remaining} remaining).`,
          'FAILURE',
          String(matchedUser.id || ''),
          { performedBy: String(matchedUser.username || maskedId), ...clientMeta }
        );
        if (fail.locked) {
          return res.status(429).json({
            success: false,
            code: 'ACCOUNT_TEMPORARILY_LOCKED',
            retryAfterSeconds: fail.retryAfterSeconds,
            error: 'Too many failed sign-in attempts. Please wait 15 minutes before trying again.',
          });
        }
        return res.status(401).json({
          success: false,
          error: GENERIC_INVALID_LOGIN_MSG,
        });
      }

      AuthController.clearFailedAttempts(attemptKey);

      if (syncHash) {
        await AuthController.persistPasswordHash(
          matchedUser.id,
          matchedUser.username,
          password,
          syncHash,
          { forceChange: Boolean(matchedUser.force_password_change || matchedUser.must_change_password) }
        );
      }

      const { token, payload, maxAge } = AuthController.issueSignedToken(
        matchedUser,
        Boolean(rememberMe)
      );

      setSessionCookie(res, token, maxAge);
      await AuthController.recordLastLogin(String(matchedUser.id || matchedUser.uid || ''), matchedUser.username);
      void AuditLogger.log(
        'AUTH_LOGIN_SUCCESS',
        String(payload.username || maskedId),
        `Sign-in succeeded (${payload.role}, method: ${parsedId.kind}).`,
        'SUCCESS',
        String(payload.id || ''),
        { performedBy: String(payload.username || maskedId), ...clientMeta }
      );

      return res.status(200).json({
        success: true,
        token,
        user: payload,
        forcePasswordChange: payload.forcePasswordChange,
        mustChangePassword: payload.mustChangePassword,
        message: 'Sign-in successful.',
      });
    } catch (err: any) {
      console.error('[AuthController.login] Error:', err?.message);
      return res.status(500).json({
        success: false,
        error: 'Unable to sign in right now. Please try again shortly.',
      });
    }
  }

  public static async register(req: Request, res: Response) {
    try {
      const {
        name,
        phone,
        parentName,
        parentMobile,
        username,
        email,
        password,
      } = req.body || {};

      const cleanName = String(name || '').trim();
      const cleanParentName = String(parentName || '').trim();

      if (cleanName.length < 2 || cleanName.length > 80) {
        return res.status(400).json({ success: false, error: 'Enter your full name (2–80 characters).' });
      }
      if (cleanParentName.length < 2 || cleanParentName.length > 80) {
        return res.status(400).json({ success: false, error: 'Enter parent or guardian full name.' });
      }

      const phoneCheck = validatePhone(phone);
      if (!phoneCheck.valid) {
        return res.status(400).json({ success: false, error: `Student mobile: ${phoneCheck.error}` });
      }

      const parentPhoneCheck = validatePhone(parentMobile);
      if (!parentPhoneCheck.valid) {
        return res.status(400).json({ success: false, error: `Parent mobile: ${parentPhoneCheck.error}` });
      }

      const emailCheck = validateEmail(email);
      if (!emailCheck.valid) {
        return res.status(400).json({
          success: false,
          error: 'A valid email address is required so you can recover your password later.',
        });
      }

      const rawUsername = String(username || '').trim() || suggestUsername(cleanName, phoneCheck.normalized);
      const usernameCheck = validateUsername(rawUsername);
      if (!usernameCheck.valid) {
        return res.status(400).json({ success: false, error: usernameCheck.error });
      }

      const passwordCheck = validatePassword(password);
      if (!passwordCheck.valid) {
        return res.status(400).json({ success: false, error: passwordCheck.error });
      }

      // Check uniqueness across username, email, and phone
      const existingByUsername = await AuthController.findAccountByIdentifier(usernameCheck.normalized);
      if (existingByUsername.user) {
        return res.status(409).json({
          success: false,
          error: 'That username is already taken. Please choose another username.',
        });
      }
      const existingByEmail = await AuthController.findAccountByIdentifier(emailCheck.normalized);
      if (existingByEmail.user) {
        return res.status(409).json({
          success: false,
          error: 'An account with this email already exists. Please sign in or use Forgot password.',
        });
      }

      const passwordHash = await PasswordService.hashPassword(password);
      let newUserId = `u-std-${Date.now()}`;

      if (isServerSupabaseConfigured) {
        const authClient = getRecoverySupabaseClient();
        if (authClient) {
          const { data: signUpData, error: signUpErr } = await authClient.auth.signUp({
            email: emailCheck.normalized,
            password,
            options: {
              data: {
                name: cleanName,
                username: usernameCheck.normalized,
                phone: phoneCheck.normalized,
                role: 'STUDENT',
              },
            },
          });
          if (signUpErr) {
            return res.status(400).json({
              success: false,
              error: signUpErr.message || 'Unable to create your account. Please try again.',
            });
          }
          if (signUpData?.user?.id) {
            newUserId = signUpData.user.id;
          }
        }

        try {
          await serverSupabase.from('users').insert({
            id: newUserId,
            username: usernameCheck.normalized,
            name: cleanName,
            email: emailCheck.normalized,
            phone: phoneCheck.normalized,
            parent_name: cleanParentName,
            parent_mobile: parentPhoneCheck.normalized,
            password_hash: passwordHash,
            role: 'STUDENT', // Always hardcoded to STUDENT on self-registration
            status: 'ACTIVE',
            force_password_change: false,
            must_change_password: false,
          });
        } catch (dbErr: any) {
          console.warn('[AuthController.register] Supabase users insert note:', dbErr?.message);
        }
      }

      const createdUser = {
        id: newUserId,
        uid: newUserId,
        username: usernameCheck.normalized,
        name: cleanName,
        email: emailCheck.normalized,
        phone: phoneCheck.normalized,
        parentName: cleanParentName,
        parentMobile: parentPhoneCheck.normalized,
        password_hash: passwordHash,
        role: 'STUDENT',
        status: 'ACTIVE',
        force_password_change: false,
        must_change_password: false,
        createdAt: new Date().toISOString(),
      };

      if (memoryStore?.users && !Array.isArray(memoryStore.users)) {
        memoryStore.users[newUserId] = createdUser;
      }

      const { token, payload, maxAge } = AuthController.issueSignedToken(createdUser, true);
      setSessionCookie(res, token, maxAge);

      return res.status(201).json({
        success: true,
        token,
        user: payload,
        message: 'Student account created successfully.',
      });
    } catch (err: any) {
      console.error('[AuthController.register] Error:', err?.message);
      return res.status(500).json({
        success: false,
        error: 'Unable to complete registration right now. Please try again.',
      });
    }
  }

  public static async logout(_req: AuthenticatedRequest, res: Response) {
    clearSessionCookie(res);
    return res.status(200).json({ success: true, message: 'Signed out.' });
  }

  public static async refresh(_req: Request, res: Response) {
    return res.status(400).json({
      success: false,
      error: 'Token refresh is managed securely by Supabase Auth.',
    });
  }

  public static async me(req: AuthenticatedRequest, res: Response) {
    if (!req.user) {
      return res.status(401).json({ success: false, error: 'Unauthorized.' });
    }
    if (req.authSource === 'bearer') {
      try {
        const serverJwt = jwt.sign(
          {
            sub: req.user.uid,
            uid: req.user.uid,
            id: req.user.id,
            role: req.user.role,
            username: req.user.username,
            name: req.user.name,
            email: req.user.email,
            phone: req.user.phone,
            forcePasswordChange: Boolean(req.user.forcePasswordChange),
          },
          JWT_SECRET,
          { expiresIn: '7d' }
        );
        setSessionCookie(res, serverJwt);
      } catch {
        // Non-fatal if cookie cannot be minted
      }
    }
    return res.status(200).json({ success: true, user: req.user });
  }

  public static async updateMe(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: 'Unauthorized.' });
      }
      const uid = req.user.id || req.user.uid;
      const { username, email, phone } = req.body || {};

      const usernameCheck = validateUsername(username);
      if (!usernameCheck.valid) {
        return res.status(400).json({ success: false, error: usernameCheck.error });
      }

      const emailCheck = validateEmail(email);
      if (!emailCheck.valid) {
        return res.status(400).json({ success: false, error: emailCheck.error });
      }

      const phoneCheck = validatePhone(phone);
      if (!phoneCheck.valid) {
        return res.status(400).json({ success: false, error: phoneCheck.error });
      }

      // Check username collision with any other account
      const existingUsername = await AuthController.findAccountByIdentifier(usernameCheck.normalized);
      if (existingUsername.user && String(existingUsername.user.id) !== String(uid)) {
        return res.status(409).json({
          success: false,
          error: 'That username is already used by another account.',
        });
      }

      const nowIso = new Date().toISOString();
      if (isServerSupabaseConfigured) {
        await serverSupabase
          .from('users')
          .update({
            username: usernameCheck.normalized,
            email: emailCheck.normalized,
            phone: phoneCheck.normalized,
            updated_at: nowIso,
          })
          .eq('id', uid);
      }

      if (memoryStore?.users && !Array.isArray(memoryStore.users) && memoryStore.users[uid]) {
        memoryStore.users[uid].username = usernameCheck.normalized;
        memoryStore.users[uid].email = emailCheck.normalized;
        memoryStore.users[uid].phone = phoneCheck.normalized;
        memoryStore.users[uid].updated_at = nowIso;
      }

      const updatedUser = {
        ...req.user,
        username: usernameCheck.normalized,
        email: emailCheck.normalized,
        phone: phoneCheck.normalized,
      };

      return res.status(200).json({
        success: true,
        user: updatedUser,
        message: 'Profile details updated successfully.',
      });
    } catch (err: any) {
      console.error('[AuthController.updateMe] Error:', err?.message);
      return res.status(500).json({
        success: false,
        error: 'Failed to update profile details.',
      });
    }
  }

  public static async changePassword(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'Unauthorized. Please sign in to change your password.',
        });
      }

      const { currentPassword, newPassword } = req.body || {};
      const uid = req.user.id || req.user.uid;

      if (!currentPassword || typeof currentPassword !== 'string') {
        return res.status(400).json({
          success: false,
          error: 'Current password is required.',
        });
      }

      const pwCheck = validatePassword(newPassword);
      if (!pwCheck.valid) {
        return res.status(400).json({ success: false, error: pwCheck.error });
      }

      if (currentPassword === newPassword) {
        return res.status(400).json({
          success: false,
          error: 'New password must be different from your current password.',
        });
      }

      const lookupId = req.user.username || req.user.email || uid;
      const { user: account } = await AuthController.findAccountByIdentifier(lookupId);
      const targetAccount = account || (memoryStore?.users?.[uid] ?? null);

      if (!targetAccount) {
        return res.status(404).json({
          success: false,
          error: 'Account record could not be located.',
        });
      }

      const { matched } = await AuthController.verifyPasswordAgainstAccount(
        targetAccount,
        currentPassword
      );
      const clientMeta = AuthController.extractClientMeta(req);
      if (!matched) {
        void AuditLogger.log(
          'PASSWORD_CHANGE_FAILURE',
          String(req.user.username || 'user'),
          `Self-service password change rejected: current password mismatch (${req.user.role}).`,
          'FAILURE',
          String(uid),
          { performedBy: String(req.user.username || uid), ...clientMeta }
        );
        return res.status(401).json({
          success: false,
          error: 'Your current password is incorrect.',
        });
      }

      const passwordHash = await PasswordService.hashPassword(newPassword);
      await AuthController.persistPasswordHash(
        uid,
        req.user.username,
        newPassword,
        passwordHash,
        { forceChange: false, syncSupabaseAuth: true }
      );

      // Re-issue fresh session token with forcePasswordChange cleared
      const { token, payload, maxAge } = AuthController.issueSignedToken(
        { ...req.user, force_password_change: false, must_change_password: false },
        true
      );
      setSessionCookie(res, token, maxAge);

      void AuditLogger.log(
        'PASSWORD_CHANGED',
        String(req.user.username || 'user'),
        `Password updated successfully (${req.user.role}).`,
        'SUCCESS',
        String(uid),
        { performedBy: String(req.user.username || uid), ...clientMeta }
      );

      return res.status(200).json({
        success: true,
        token,
        user: payload,
        message: 'Password updated successfully.',
      });
    } catch (err: any) {
      console.error('[AuthController.changePassword] Error:', err?.message);
      return res.status(500).json({
        success: false,
        error: 'Unable to change password right now. Please try again.',
      });
    }
  }

  /**
   * Self-service password recovery via Supabase Auth email recovery link.
   * Never leaks whether an account exists, never exposes emails, and never issues on-screen OTPs.
   */
  public static async requestPasswordReset(req: Request, res: Response) {
    try {
      const { identifier, redirectTo } = req.body || {};
      const parsedId = validateLoginIdentifier(String(identifier || ''));

      if (!parsedId.valid) {
        return res.status(400).json({
          success: false,
          error: parsedId.error || 'Enter your Roll Number, Email, Mobile, or Username.',
        });
      }

      const authClient = getRecoverySupabaseClient();
      if (!isServerSupabaseConfigured || !authClient) {
        return res.status(503).json({
          success: false,
          code: 'RECOVERY_UNAVAILABLE',
          error:
            'Email password recovery is not configured on this server yet. Please contact the Sunshine Classes office for assistance.',
        });
      }

      const safeRedirectTo = getSafeRedirectUrl(req, redirectTo);
      let emailToSend = '';

      if (parsedId.kind === 'email') {
        emailToSend = parsedId.value;
      } else {
        const { user } = await AuthController.findAccountByIdentifier(parsedId.value);
        if (user?.email) {
          const emailCheck = validateEmail(user.email);
          if (emailCheck.valid) {
            emailToSend = emailCheck.normalized;
          }
        }
      }

      const clientMeta = AuthController.extractClientMeta(req);
      const maskedId = AuthController.maskIdentifierForLog(parsedId.value, parsedId.kind);
      let dispatchChannel = 'NONE';

      if (emailToSend) {
        let sentViaSupabase = false;

        // Primary: deliver recovery emails via Supabase Auth
        try {
          const { error } = await authClient.auth.resetPasswordForEmail(emailToSend, {
            redirectTo: safeRedirectTo,
          });
          if (!error) {
            sentViaSupabase = true;
            dispatchChannel = 'SUPABASE_AUTH';
          } else {
            console.warn(
              '[AuthController.requestPasswordReset] Supabase Auth recovery email declined:',
              error.status || '',
              error.message || 'unknown_error'
            );
          }
        } catch (sbErr: any) {
          console.warn(
            '[AuthController.requestPasswordReset] Supabase Auth recovery email failed:',
            sbErr?.message || 'unknown_error'
          );
        }

        // Secondary fallback: Brevo SMTP/API only if Supabase Auth failed and Brevo is configured
        if (!sentViaSupabase && isSmtpConfigured() && serverSupabase?.auth?.admin?.generateLink) {
          try {
            const { data: linkData, error: linkErr } = await serverSupabase.auth.admin.generateLink({
              type: 'recovery',
              email: emailToSend,
              options: { redirectTo: safeRedirectTo },
            });
            const actionLink = linkData?.properties?.action_link;
            if (!linkErr && actionLink) {
              const mailResult = await EmailService.sendPasswordRecoveryEmail({
                to: emailToSend,
                recoveryUrl: actionLink,
              });
              if (mailResult?.success) {
                dispatchChannel = 'BREVO';
              } else {
                console.warn('[AuthController.requestPasswordReset] Brevo fallback returned unsuccessful status.');
              }
            } else if (linkErr) {
              console.warn(
                '[AuthController.requestPasswordReset] Admin recovery link generation skipped:',
                linkErr.status || '',
                linkErr.message || 'unknown_error'
              );
            }
          } catch (smtpErr: any) {
            console.warn(
              '[AuthController.requestPasswordReset] Brevo fallback delivery failed:',
              smtpErr?.message || 'unknown_error'
            );
          }
        }
      }

      // Log neutral event metadata only (never log recovery URLs, tokens, or account existence)
      void AuditLogger.log(
        'PASSWORD_RESET_REQUESTED',
        maskedId,
        `Password recovery request processed (${parsedId.kind}, channel: ${dispatchChannel}).`,
        'SUCCESS',
        undefined,
        { performedBy: maskedId, ...clientMeta }
      );

      // Always return a uniform neutral response to prevent account enumeration
      return res.status(200).json({
        success: true,
        message: GENERIC_RECOVERY_MSG,
      });
    } catch (err: any) {
      console.error('[AuthController.requestPasswordReset] Error:', err?.message);
      return res.status(500).json({
        success: false,
        error: 'Unable to process recovery request right now. Please try again later.',
      });
    }
  }

  /**
   * Completes a Supabase recovery link reset by enforcing password policy
   * and synchronizing the bcrypt hash + clearing forced-change flags.
   */
  public static async completeRecovery(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          error: 'Recovery session is invalid or expired. Please request a new reset link.',
        });
      }

      const { newPassword } = req.body || {};
      const pwCheck = validatePassword(newPassword);
      if (!pwCheck.valid) {
        return res.status(400).json({ success: false, error: pwCheck.error });
      }

      const uid = req.user.id || req.user.uid;
      const passwordHash = await PasswordService.hashPassword(newPassword);

      await AuthController.persistPasswordHash(
        uid,
        req.user.username,
        newPassword,
        passwordHash,
        { forceChange: false, syncSupabaseAuth: true }
      );

      clearSessionCookie(res);

      const clientMeta = AuthController.extractClientMeta(req);
      void AuditLogger.log(
        'PASSWORD_RESET_COMPLETED',
        String(req.user.username || 'user'),
        `Password reset finalized via recovery session (${req.user.role}).`,
        'SUCCESS',
        String(uid),
        { performedBy: String(req.user.username || uid), ...clientMeta }
      );

      return res.status(200).json({
        success: true,
        message: 'Your password has been updated. You can now sign in with your new password.',
      });
    } catch (err: any) {
      console.error('[AuthController.completeRecovery] Error:', err?.message);
      return res.status(500).json({
        success: false,
        error: 'Failed to finalize password reset. Please try again.',
      });
    }
  }

  /**
   * Deprecated OTP code endpoint — intentionally disabled in favor of Supabase Auth email recovery links.
   */
  public static async resetPasswordWithCode(_req: Request, res: Response) {
    return res.status(410).json({
      success: false,
      code: 'OTP_RESET_DISABLED',
      error:
        'Code-based password reset has been replaced with secure email recovery links. Please use Forgot password to receive a reset link.',
    });
  }

  public static async resetPassword(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: 'Unauthorized.' });
      }

      const resetterRole = req.user.role;
      if (resetterRole !== 'SUPER_ADMIN' && resetterRole !== 'ADMIN' && resetterRole !== 'FOUNDER') {
        return res.status(403).json({
          success: false,
          error: 'Forbidden: Only administrators can reset another user password.',
        });
      }

      const { targetUserId, newPassword } = req.body || {};
      const uid = String(targetUserId || '').trim();
      if (!uid) {
        return res.status(400).json({ success: false, error: 'Target user ID is required.' });
      }

      let tempPassword = '';
      if (newPassword) {
        const pwCheck = validatePassword(newPassword);
        if (!pwCheck.valid) {
          return res.status(400).json({ success: false, error: pwCheck.error });
        }
        tempPassword = newPassword;
      } else {
        tempPassword = PasswordService.generateTemporaryPassword(12);
      }

      const passwordHash = await PasswordService.hashPassword(tempPassword);
      await AuthController.persistPasswordHash(uid, undefined, tempPassword, passwordHash, {
        forceChange: true,
        syncSupabaseAuth: true,
      });

      const clientMeta = AuthController.extractClientMeta(req);
      void AuditLogger.log(
        'ADMIN_PASSWORD_RESET',
        String(req.user.username || 'admin'),
        `Administrator issued password reset for target user ID: ${uid} (force change enabled).`,
        'SUCCESS',
        String(req.user.id || req.user.uid || ''),
        { performedBy: String(req.user.username || req.user.id || 'admin'), ...clientMeta }
      );

      return res.status(200).json({
        success: true,
        message: 'Temporary password generated. User will be prompted to set a new password on sign-in.',
        tempPassword,
        mustChangePassword: true,
      });
    } catch (err: any) {
      console.error('[AuthController.resetPassword] Error:', err?.message);
      return res.status(500).json({
        success: false,
        error: 'Failed to reset user password.',
      });
    }
  }

  public static async unlockAccount(req: AuthenticatedRequest, res: Response) {
    try {
      if (!req.user) {
        return res.status(401).json({ success: false, error: 'Unauthorized.' });
      }

      const role = req.user.role;
      if (role !== 'SUPER_ADMIN' && role !== 'ADMIN' && role !== 'FOUNDER') {
        return res.status(403).json({
          success: false,
          error: 'Forbidden: Only administrators can unlock accounts.',
        });
      }

      const { targetUserId } = req.body || {};
      const uid = String(targetUserId || '').trim();
      if (!uid) {
        return res.status(400).json({ success: false, error: 'Target user ID is required.' });
      }

      if (isServerSupabaseConfigured) {
        try {
          await serverSupabase
            .from('users')
            .update({
              is_locked: false,
              status: 'ACTIVE',
              updated_at: new Date().toISOString(),
            })
            .eq('id', uid);

          if (serverSupabase?.auth?.admin) {
            await serverSupabase.auth.admin.updateUserById(uid, {
              ban_duration: 'none',
            });
          }
        } catch (e: any) {
          console.warn('[AuthController.unlockAccount] Supabase update note:', e?.message);
        }
      }

      // Clear any in-memory rate-limit lockouts matching this account
      for (const key of AuthController.loginAttempts.keys()) {
        if (key.endsWith(`:${uid.toLowerCase()}`)) {
          AuthController.loginAttempts.delete(key);
        }
      }

      const clientMeta = AuthController.extractClientMeta(req);
      void AuditLogger.log(
        'ADMIN_ACCOUNT_UNLOCKED',
        String(req.user.username || 'admin'),
        `Administrator unlocked account ID: ${uid}.`,
        'SUCCESS',
        String(req.user.id || req.user.uid || ''),
        { performedBy: String(req.user.username || req.user.id || 'admin'), ...clientMeta }
      );

      return res.status(200).json({
        success: true,
        message: 'Account unlocked successfully.',
      });
    } catch (err: any) {
      console.error('[AuthController.unlockAccount] Error:', err?.message);
      return res.status(500).json({
        success: false,
        error: 'Failed to unlock account.',
      });
    }
  }

  /**
   * Minimal internal student resolver (never exposes email/mobile publicly to prevent data scraping).
   */
  public static async resolveStudent(req: Request, res: Response) {
    try {
      const rawIdentifier = String(req.query.identifier || req.body?.identifier || '').trim();
      const parsedId = validateLoginIdentifier(rawIdentifier);
      if (!parsedId.valid) {
        return res.status(400).json({ success: false, error: 'Valid identifier is required.' });
      }

      const { user } = await AuthController.findAccountByIdentifier(parsedId.value);
      if (!user) {
        return res.status(404).json({ success: false, error: 'Account not found.' });
      }

      return res.status(200).json({
        success: true,
        exists: true,
        identifierKind: parsedId.kind,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: 'Failed to verify identifier.' });
    }
  }
}

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { serverSupabase, isServerSupabaseConfigured } from '../shared/db';

function resolveFallbackSecret(): string {
  if (process.env.NODE_ENV === 'production') {
    return crypto.randomBytes(32).toString('hex');
  }
  const secretPath = path.join(process.cwd(), 'data_private', '.runtime_jwt_secret');
  try {
    if (fs.existsSync(secretPath)) {
      const existing = fs.readFileSync(secretPath, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.mkdirSync(path.dirname(secretPath), { recursive: true });
    fs.writeFileSync(secretPath, generated, { mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

// Runtime-generated fallback secret when env vars are unset (never hardcoded)
const EPHEMERAL_SECRET = resolveFallbackSecret();
export const JWT_SECRET =
  process.env.JWT_SECRET ||
  process.env.SUPABASE_JWT_SECRET ||
  EPHEMERAL_SECRET;

export const SESSION_COOKIE_NAME = 'sunshine_access_token';

export interface AuthenticatedRequest extends Request {
  body: any;
  query: any;
  params: any;
  headers: any;
  cookies: any;
  ip: any;
  authSource?: 'bearer' | 'cookie';
  accessToken?: string;
  user?: {
    uid: string;
    id: string;
    userId: string;
    role: string;
    email?: string;
    username?: string;
    name?: string;
    phone?: string;
    forcePasswordChange?: boolean;
  };
}

export function setSessionCookie(res: Response, token: string, maxAgeSeconds: number = 7 * 24 * 60 * 60): void {
  const cookieParts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAgeSeconds}`,
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ];
  res.setHeader('Set-Cookie', cookieParts.join('; '));
}

export function clearSessionCookie(res: Response): void {
  const cookieParts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
  ];
  res.setHeader('Set-Cookie', cookieParts.join('; '));
}

function getExpectedHost(req: Request): string {
  const forwardedHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
  return (forwardedHost || String(req.headers.host || '')).toLowerCase();
}

export function isSameOriginRequest(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) {
    // Allow requests without Origin (same-origin navigations or server-to-server)
    return true;
  }
  try {
    const parsedOrigin = new URL(String(origin));
    const expectedHost = getExpectedHost(req);
    return !expectedHost || parsedOrigin.host.toLowerCase() === expectedHost;
  } catch {
    return false;
  }
}

export async function authMiddleware(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const tokenCandidates: Array<{ token: string; authSource: 'bearer' | 'cookie' }> = [];
  const seenTokens = new Set<string>();
  const addCandidate = (rawToken: string | undefined, source: 'bearer' | 'cookie') => {
    const cleaned = String(rawToken || '').trim();
    if (cleaned && !seenTokens.has(cleaned)) {
      seenTokens.add(cleaned);
      tokenCandidates.push({ token: cleaned, authSource: source });
    }
  };

  const authHeader = req.headers.authorization || req.headers.Authorization;
  if (authHeader && typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    addCandidate(authHeader.slice(7), 'bearer');
  }

  if (
    req.cookies &&
    (req.cookies[SESSION_COOKIE_NAME] || req.cookies.sunshine_token || req.cookies['sb-access-token'])
  ) {
    addCandidate(
      req.cookies[SESSION_COOKIE_NAME] || req.cookies.sunshine_token || req.cookies['sb-access-token'],
      'cookie'
    );
  } else if (req.headers.cookie) {
    const match = req.headers.cookie.match(
      /(?:^|;\s*)(?:sunshine_access_token|sunshine_token|sb-access-token)=([^;]*)/
    );
    if (match) {
      addCandidate(decodeURIComponent(match[1]), 'cookie');
    }
  }

  // Fail closed when no token is present
  if (tokenCandidates.length === 0) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: Authentication credentials required.',
      code: 'UNAUTHORIZED',
    });
  }

  let authenticatedUser: AuthenticatedRequest['user'] | undefined;
  let token: string | undefined;
  let authSource: 'bearer' | 'cookie' | undefined;
  let sawExpiredJwt = false;
  let sawLegacyToken = false;

  for (const candidate of tokenCandidates) {
    // Reject unsigned legacy base64 tokens outright
    if (candidate.token.startsWith('dev_')) {
      sawLegacyToken = true;
      continue;
    }

    // 1. Verify signed JWT issued by this server first
    try {
      const decoded = jwt.verify(candidate.token, JWT_SECRET) as any;
      if (decoded && (decoded.sub || decoded.uid || decoded.id)) {
        const uid = String(decoded.sub || decoded.uid || decoded.id);
        let role = String(decoded.role || 'STUDENT');
        let username = String(decoded.username || decoded.email?.split('@')[0] || 'user');
        let name = String(decoded.name || 'User');
        let email = decoded.email ? String(decoded.email) : undefined;
        let phone = decoded.phone ? String(decoded.phone) : undefined;
        let forcePasswordChange = Boolean(decoded.forcePasswordChange || decoded.mustChangePassword);

        if (isServerSupabaseConfigured) {
          try {
            const { data: dbUser } = await serverSupabase
              .from('users')
              .select('role, username, name, email, phone, force_password_change, must_change_password, is_locked, status')
              .eq('id', uid)
              .maybeSingle();

            if (dbUser) {
              if (dbUser.is_locked || String(dbUser.status || '').toUpperCase() === 'LOCKED') {
                return res.status(403).json({
                  success: false,
                  error: 'Your account is locked. Please contact the administrator.',
                  code: 'ACCOUNT_LOCKED',
                });
              }
              role = String(dbUser.role || role);
              username = String(dbUser.username || username);
              name = String(dbUser.name || name);
              email = dbUser.email ? String(dbUser.email) : email;
              phone = dbUser.phone ? String(dbUser.phone) : phone;
              forcePasswordChange = Boolean(dbUser.force_password_change || dbUser.must_change_password);
            }
          } catch {
            // Offline / DB hiccup — retain cryptographically verified claims
          }
        }

        authenticatedUser = {
          uid,
          id: uid,
          userId: uid,
          email,
          phone,
          role: role.toUpperCase().replace('-', '_'),
          username,
          name,
          forcePasswordChange,
        };
        token = candidate.token;
        authSource = candidate.authSource;
        break;
      }
    } catch (jwtErr: any) {
      if (jwtErr?.name === 'TokenExpiredError') {
        sawExpiredJwt = true;
      }
      // Otherwise fall through to Supabase Auth verification
    }

    // 2. Verify Supabase Auth JWT (also supports recovery session tokens for /api/auth/complete-recovery)
    if (!authenticatedUser && isServerSupabaseConfigured) {
      try {
        const { data, error } = await serverSupabase.auth.getUser(candidate.token);
        if (!error && data?.user) {
          token = candidate.token;
          authSource = candidate.authSource;
          const sbUser = data.user;
          const uid = sbUser.id;
        // Default strictly to STUDENT; never trust OAuth user_metadata for role elevation
        let role = 'STUDENT';
        let username = sbUser.user_metadata?.username || sbUser.email?.split('@')[0] || 'user';
        let name = sbUser.user_metadata?.name || sbUser.user_metadata?.full_name || 'User';
        let phone: string | undefined;
        let forcePasswordChange = false;

        let matchedRegisteredUser = false;

        try {
          const { data: dbUser } = await serverSupabase
            .from('users')
            .select('id, role, username, name, email, phone, force_password_change, must_change_password, is_locked, status')
            .eq('id', uid)
            .maybeSingle();

          const resolvedDbUser = dbUser || (sbUser.email
            ? (
                await serverSupabase
                  .from('users')
                  .select('id, role, username, name, email, phone, force_password_change, must_change_password, is_locked, status')
                  .ilike('email', sbUser.email)
                  .maybeSingle()
              ).data
            : null);

          if (resolvedDbUser) {
            matchedRegisteredUser = true;
            if (resolvedDbUser.is_locked || String(resolvedDbUser.status || '').toUpperCase() === 'LOCKED') {
              return res.status(403).json({
                success: false,
                error: 'Your account is locked. Please contact the administrator.',
                code: 'ACCOUNT_LOCKED',
              });
            }
            role = String(resolvedDbUser.role || role);
            username = String(resolvedDbUser.username || username);
            name = String(resolvedDbUser.name || name);
            phone = resolvedDbUser.phone ? String(resolvedDbUser.phone) : undefined;
            forcePasswordChange = Boolean(
              resolvedDbUser.force_password_change || resolvedDbUser.must_change_password
            );
          } else if (sbUser.email) {
            const { data: teacherRecord } = await serverSupabase
              .from('teachers')
              .select('id, name, email, mobile')
              .ilike('email', sbUser.email)
              .maybeSingle();

            if (teacherRecord) {
              matchedRegisteredUser = true;
              role = 'TEACHER';
              username = teacherRecord.email?.split('@')[0] || username;
              name = String(teacherRecord.name || name);
              phone = teacherRecord.mobile ? String(teacherRecord.mobile) : undefined;
            } else {
              const { data: studentRecord } = await serverSupabase
                .from('students')
                .select('id, name, roll_no, email, mobile')
                .ilike('email', sbUser.email)
                .maybeSingle();

              if (studentRecord) {
                matchedRegisteredUser = true;
                role = 'STUDENT';
                username = String(studentRecord.roll_no || studentRecord.email?.split('@')[0] || username);
                name = String(studentRecord.name || name);
                phone = studentRecord.mobile ? String(studentRecord.mobile) : undefined;
              }
            }
          }

          if (!matchedRegisteredUser) {
            return res.status(403).json({
              success: false,
              error: `The Google account (${sbUser.email || 'unknown'}) is not registered with Sunshine Classes. Please sign in with your Roll No, Email, or Mobile, or contact the administrator.`,
              code: 'UNREGISTERED_ACCOUNT',
            });
          }
        } catch {
          // DB query unavailable — fail closed for unverified external accounts
          return res.status(401).json({
            success: false,
            error: 'Unable to verify your registered account right now. Please try again.',
            code: 'ACCOUNT_LOOKUP_FAILED',
          });
        }

          authenticatedUser = {
            uid,
            id: uid,
            userId: uid,
            email: sbUser.email,
            phone,
            role: role.toUpperCase().replace('-', '_'),
            username,
            name,
            forcePasswordChange,
          };
          break;
        }
      } catch {
        // Continue to next candidate token (e.g., HttpOnly session cookie)
      }
    }
  }

  if (!authenticatedUser) {
    if (sawExpiredJwt) {
      return res.status(401).json({
        success: false,
        error: 'Session expired. Please sign in again.',
        code: 'TOKEN_EXPIRED',
      });
    }
    if (sawLegacyToken) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized: Legacy unsigned session tokens are no longer accepted. Please sign in again.',
        code: 'LEGACY_TOKEN_REJECTED',
      });
    }
    return res.status(401).json({
      success: false,
      error: 'Unauthorized: Invalid or expired authentication token.',
      code: 'UNAUTHORIZED',
    });
  }

  // Protect cookie-authenticated state-changing requests against cross-site forgery
  if (
    authSource === 'cookie' &&
    ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase()) &&
    !isSameOriginRequest(req) &&
    !req.headers['x-requested-with']
  ) {
    return res.status(403).json({
      success: false,
      error: 'Forbidden: Cross-origin request blocked.',
      code: 'CSRF_ORIGIN_MISMATCH',
    });
  }

  req.authSource = authSource;
  req.accessToken = token;
  req.user = authenticatedUser;
  return next();
}

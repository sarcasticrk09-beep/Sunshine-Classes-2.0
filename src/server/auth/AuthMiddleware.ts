import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { serverSupabase, serverSupabaseUrl, isServerSupabaseConfigured } from '../shared/db';

interface CachedJwks {
  fetchedAt: number;
  keys: Map<string, crypto.KeyObject>;
}

const JWKS_TTL_MS = 10 * 60 * 1000;
let jwksCache: CachedJwks | null = null;

async function getSupabaseJwksKey(kid: string | undefined): Promise<crypto.KeyObject | null> {
  if (!isServerSupabaseConfigured || !serverSupabaseUrl || serverSupabaseUrl.includes('placeholder')) {
    return null;
  }
  const cleanUrl = serverSupabaseUrl.replace(/\/+$/, '');
  const now = Date.now();
  if (!jwksCache || now - jwksCache.fetchedAt > JWKS_TTL_MS || (kid && !jwksCache.keys.has(kid))) {
    try {
      const resp = await fetch(`${cleanUrl}/auth/v1/.well-known/jwks.json`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (!resp.ok) return null;
      const body = (await resp.json()) as { keys?: Array<Record<string, any>> };
      const map = new Map<string, crypto.KeyObject>();
      for (const jwk of body?.keys || []) {
        if (jwk?.kty === 'EC' && jwk?.crv === 'P-256' && jwk?.kid) {
          try {
            const keyObj = crypto.createPublicKey({ key: jwk as any, format: 'jwk' });
            map.set(String(jwk.kid), keyObj);
          } catch {
            // Skip malformed JWK entry
          }
        }
      }
      if (map.size > 0) {
        jwksCache = { fetchedAt: now, keys: map };
      }
    } catch {
      return null;
    }
  }
  if (!jwksCache || jwksCache.keys.size === 0) return null;
  if (kid) return jwksCache.keys.get(kid) || null;
  return jwksCache.keys.values().next().value || null;
}

interface VerifiedSupabaseUser {
  id: string;
  email?: string;
  user_metadata?: Record<string, any>;
}

async function verifySupabaseAccessToken(
  rawToken: string
): Promise<{ user: VerifiedSupabaseUser | null; expired?: boolean; reason?: string }> {
  if (!isServerSupabaseConfigured) {
    return { user: null, reason: 'supabase_unconfigured' };
  }

  let lastReason: string | undefined;

  // 2a. Authoritative GoTrue lookup via serverSupabase client
  try {
    const { data, error } = await serverSupabase.auth.getUser(rawToken);
    if (!error && data?.user?.id) {
      return {
        user: {
          id: data.user.id,
          email: data.user.email,
          user_metadata: data.user.user_metadata,
        },
      };
    }
    if (error) {
      const msg = String(error.message || '').toLowerCase();
      lastReason = `${error.status || 401}:${error.message || 'getUser_failed'}`;
      console.warn('[AuthMiddleware] Supabase getUser failed:', error.status || '', error.message || 'unknown');
      if (msg.includes('expired')) {
        return { user: null, expired: true, reason: lastReason };
      }
    }
  } catch (err: any) {
    lastReason = err?.message || 'getUser_exception';
    console.warn('[AuthMiddleware] Supabase getUser exception:', lastReason);
  }

  // 2b. Direct GoTrue /auth/v1/user check using anon/publishable key (handles sb_secret header quirks)
  const isStaging = process.env.APP_ENV === 'staging';
  const publicAnonKey = isStaging
    ? process.env.STAGING_SUPABASE_ANON_KEY || process.env.VITE_STAGING_SUPABASE_ANON_KEY || ''
    : process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY || '';
  const cleanUrl = serverSupabaseUrl.replace(/\/+$/, '');
  if (publicAnonKey && !publicAnonKey.includes('placeholder') && !cleanUrl.includes('placeholder')) {
    try {
      const userRes = await fetch(`${cleanUrl}/auth/v1/user`, {
        method: 'GET',
        headers: {
          apikey: publicAnonKey,
          Authorization: `Bearer ${rawToken}`,
        },
      });
      if (userRes.ok) {
        const userJson = (await userRes.json()) as any;
        if (userJson?.id) {
          return {
            user: {
              id: String(userJson.id),
              email: userJson.email ? String(userJson.email) : undefined,
              user_metadata: userJson.user_metadata || {},
            },
          };
        }
      } else {
        const errBody = await userRes.json().catch(() => ({} as any));
        const msg = String(errBody?.msg || errBody?.message || errBody?.error_description || '');
        if (msg) {
          console.warn('[AuthMiddleware] Supabase anon /auth/v1/user failed:', userRes.status, msg);
          lastReason = `${userRes.status}:${msg}`;
        }
        if (msg.toLowerCase().includes('expired')) {
          return { user: null, expired: true, reason: lastReason };
        }
      }
    } catch (err: any) {
      lastReason = err?.message || lastReason;
    }
  }

  // 2c. Cryptographic ES256 JWKS verification against the project's public issuer
  try {
    const decodedHeader = jwt.decode(rawToken, { complete: true }) as
      | { header?: { alg?: string; kid?: string } }
      | null;
    if (decodedHeader?.header?.alg === 'ES256') {
      const pubKey = await getSupabaseJwksKey(decodedHeader.header.kid);
      if (pubKey) {
        const verified = jwt.verify(rawToken, pubKey, {
          algorithms: ['ES256'],
          issuer: `${cleanUrl}/auth/v1`,
        }) as any;
        if (verified?.sub) {
          return {
            user: {
              id: String(verified.sub),
              email: verified.email ? String(verified.email) : undefined,
              user_metadata: verified.user_metadata || {},
            },
          };
        }
      }
    }
  } catch (jwksErr: any) {
    if (jwksErr?.name === 'TokenExpiredError') {
      return { user: null, expired: true, reason: 'jwks_expired' };
    }
    console.warn('[AuthMiddleware] Supabase JWKS verify failed:', jwksErr?.message || jwksErr);
  }

  return { user: null, reason: lastReason };
}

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

    // 2. Verify Supabase Auth JWT (getUser -> anon /auth/v1/user -> cryptographic ES256 JWKS)
    if (!authenticatedUser && isServerSupabaseConfigured) {
      try {
        const sbVerify = await verifySupabaseAccessToken(candidate.token);
        if (sbVerify.expired) {
          sawExpiredJwt = true;
        }
        if (sbVerify.user) {
          token = candidate.token;
          authSource = candidate.authSource;
          const sbUser = sbVerify.user;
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

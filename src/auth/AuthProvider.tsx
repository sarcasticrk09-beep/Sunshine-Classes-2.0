import React, { useState, useEffect, useCallback } from 'react';
import {
  supabase,
  isSupabaseConfigured,
  setCachedIdToken,
  getCachedIdToken,
} from '../lib/supabase';
import { auditLogsService } from '../services/dbService';
import { AuthContext } from './AuthContext';
import { User, UserRole, AuditLog } from '../types';
import { SEED_USERS, SEED_STUDENTS, SEED_TEACHERS } from '../data';
import { simpleSecureHash, verifyPassword } from '../utils/security';
import {
  validateLoginIdentifier,
  validatePassword,
  validateUsername,
  validateEmail,
  validatePhone,
} from '../utils/authValidation';

export { simpleSecureHash, verifyPassword };

export class AuthRequestError extends Error {
  public readonly status?: number;
  public readonly code?: string;
  public readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    options?: { status?: number; code?: string; retryAfterSeconds?: number }
  ) {
    super(message);
    this.name = 'AuthRequestError';
    this.status = options?.status;
    this.code = options?.code;
    this.retryAfterSeconds = options?.retryAfterSeconds;
  }
}

export function getClientInfo() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  let browser = 'Unknown Browser';
  let os = 'Unknown OS';

  if (ua.includes('Firefox')) browser = 'Firefox';
  else if (ua.includes('Chrome')) browser = 'Chrome';
  else if (ua.includes('Safari')) browser = 'Safari';
  else if (ua.includes('Edge')) browser = 'Edge';

  if (ua.includes('Windows')) os = 'Windows';
  else if (ua.includes('Macintosh')) os = 'macOS';
  else if (ua.includes('Linux')) os = 'Linux';
  else if (ua.includes('Android')) os = 'Android';
  else if (ua.includes('iPhone')) os = 'iOS';

  return {
    deviceInfo: `${os} / ${browser}`,
    ipAddress: 'server-recorded',
  };
}

function sanitizeRole(roleStr: string | null | undefined): UserRole {
  if (!roleStr) return 'STUDENT';
  const r = roleStr.trim().toUpperCase();
  if (r === 'SUPER_ADMIN' || r === 'ADMIN' || r === 'OWNER' || r === 'SUPER_ADMINISTRATOR' || r === 'FOUNDER' || r === 'CO_FOUNDER') {
    return 'SUPER_ADMIN';
  }
  if (r === 'RECEPTION' || r === 'RECEPTIONIST') {
    return 'RECEPTIONIST';
  }
  if (r === 'TEACHER' || r === 'FACULTY' || r === 'INSTRUCTOR') {
    return 'TEACHER';
  }
  return 'STUDENT';
}

function isUrlRecoveryFlow(): boolean {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash || '';
  const search = window.location.search || '';
  const path = window.location.pathname || '';
  return (
    path.endsWith('/reset-password') ||
    hash.includes('type=recovery') ||
    search.includes('type=recovery')
  );
}

interface AuthProviderProps {
  children: React.ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [googleLoading, setGoogleLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(() => isUrlRecoveryFlow());

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const clearClientAuthState = useCallback(() => {
    setCurrentUser(null);
    setRole(null);
    setToken(null);
    setCachedIdToken(null);
    try {
      sessionStorage.removeItem('sunshine_active_session');
      localStorage.removeItem('sunshine_active_session');
      sessionStorage.removeItem('sunshine_access_token');
      localStorage.removeItem('sunshine_access_token');
      localStorage.removeItem('sunshine_custom_passwords');
      localStorage.removeItem('sunshine_reset_codes');
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const applyAuthenticatedUser = useCallback((userObj: User, accessToken?: string | null) => {
    const cleanRole = sanitizeRole(userObj.role);
    const normalizedUser: User = {
      ...userObj,
      id: userObj.id || userObj.uid,
      uid: userObj.uid || userObj.id,
      role: cleanRole,
    };
    setCurrentUser(normalizedUser);
    setRole(cleanRole);
    if (accessToken) {
      setToken(accessToken);
      setCachedIdToken(accessToken);
    }
  }, []);

  const writeAuditLog = useCallback(
    async (userId: string, username: string, action: string, details: string, performedBy?: string) => {
      try {
        const info = getClientInfo();
        const logId = `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const newLog: AuditLog = {
          id: logId,
          userId: userId || 'SYSTEM',
          username: username || 'system',
          action,
          details,
          timestamp: new Date().toISOString(),
          performedBy: performedBy || username || 'System',
          ipAddress: info.ipAddress,
          deviceInfo: info.deviceInfo,
        };
        await auditLogsService.create(newLog);
      } catch {
        // Non-blocking audit log failure
      }
    },
    []
  );

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
  }, []);

  // Hydrate authenticated session securely from server HttpOnly cookie or Supabase Auth
  useEffect(() => {
    let active = true;
    let inFlightToken: string | null = null;
    let resolvedToken: string | null = null;

    const resolveSupabaseUser = async (session: any) => {
      if (!session?.user) return;
      const accessToken = session.access_token || '';
      if (accessToken && (accessToken === inFlightToken || accessToken === resolvedToken)) {
        return;
      }
      inFlightToken = accessToken || '__pending__';
      const supabaseUser = session.user;
      if (accessToken) {
        setCachedIdToken(accessToken);
        if (active) setToken(accessToken);
      }

      // If user clicked a password recovery email link, enter recovery mode instead of dashboard redirect
      if (isUrlRecoveryFlow()) {
        if (active) setIsPasswordRecovery(true);
        inFlightToken = null;
        return;
      }

      // 1. Resolve via server API first (uses service role, immune to client RLS blocks)
      if (accessToken) {
        try {
          const meRes = await fetch('/api/auth/me', {
            method: 'GET',
            headers: { Authorization: `Bearer ${accessToken}` },
            credentials: 'include',
          });
          const meData = await meRes.json().catch(() => ({}));
          if (meRes.ok && meData?.success && meData?.user && active) {
            resolvedToken = accessToken;
            inFlightToken = null;
            setAuthError(null);
            applyAuthenticatedUser(
              {
                id: meData.user.id || meData.user.uid || supabaseUser.id,
                uid: meData.user.uid || meData.user.id || supabaseUser.id,
                username: meData.user.username || supabaseUser.email?.split('@')[0] || 'user',
                name: meData.user.name || supabaseUser.user_metadata?.full_name || 'User',
                email: meData.user.email || supabaseUser.email || '',
                role: sanitizeRole(meData.user.role),
                phone: meData.user.phone || '',
                forcePasswordChange: Boolean(meData.user.forcePasswordChange || meData.user.mustChangePassword),
                mustChangePassword: Boolean(meData.user.forcePasswordChange || meData.user.mustChangePassword),
              },
              accessToken
            );
            return;
          }
          if (meRes.status === 403 && active) {
            inFlightToken = null;
            const msg =
              meData?.error ||
              `The Google account (${supabaseUser.email || 'unknown'}) is not registered with Sunshine Classes.`;
            try {
              await supabase.auth.signOut();
            } catch {
              // Ignore
            }
            clearClientAuthState();
            setAuthError(msg);
            await writeAuditLog(
              supabaseUser.id,
              supabaseUser.email || 'unknown',
              'BLOCKED_UNAUTHORIZED_LOGIN',
              `Blocked unregistered or locked Google account (${supabaseUser.email || 'unknown'}).`
            );
            return;
          }
          if (meRes.status === 401 && active) {
            inFlightToken = null;
            const msg =
              meData?.error ||
              'Your sign-in session is invalid or expired. Please sign in again.';
            try {
              await supabase.auth.signOut();
            } catch {
              // Ignore
            }
            clearClientAuthState();
            setAuthError(msg);
            return;
          }
          inFlightToken = null;
        } catch {
          inFlightToken = null;
          // Network outage — fail closed with a clear error instead of granting unverified seed access
          if (active) {
            clearClientAuthState();
            setAuthError(
              'Unable to verify your sign-in session with the server right now. Please try again.'
            );
          }
          return;
        }
      }

      let profile: any = null;
      try {
        const { data: profileById } = await supabase
          .from('users')
          .select('id, username, name, email, role, phone, force_password_change, must_change_password')
          .eq('id', supabaseUser.id)
          .maybeSingle();

        if (profileById) {
          profile = profileById;
        } else if (supabaseUser.email) {
          const { data: profileByEmail } = await supabase
            .from('users')
            .select('id, username, name, email, role, phone, force_password_change, must_change_password')
            .ilike('email', supabaseUser.email)
            .maybeSingle();
          if (profileByEmail) profile = profileByEmail;
        }
      } catch {
        // Fall through to enrolled table lookup
      }

      if (!profile && supabaseUser.email) {
        const seedMatch = SEED_USERS.find(
          (u) => u.email.toLowerCase() === supabaseUser.email.toLowerCase()
        );
        if (seedMatch) {
          profile = {
            id: seedMatch.id,
            username: seedMatch.username,
            name: seedMatch.name,
            email: seedMatch.email,
            role: seedMatch.role,
            phone: seedMatch.phone,
            force_password_change: seedMatch.forcePasswordChange,
          };
        }
      }

      if (!profile && supabaseUser.email) {
        try {
          const { data: studentRecord } = await supabase
            .from('students')
            .select('id, name, roll_no, email, mobile')
            .ilike('email', supabaseUser.email)
            .maybeSingle();
          if (studentRecord) {
            profile = {
              id: studentRecord.id,
              username: studentRecord.roll_no || supabaseUser.email.split('@')[0],
              name: studentRecord.name,
              email: studentRecord.email,
              role: 'STUDENT',
              phone: studentRecord.mobile || '',
            };
          }
        } catch {
          // Ignore
        }

        if (!profile) {
          const matchedSeedStudent = SEED_STUDENTS.find(
            (s) => s.email && s.email.toLowerCase() === supabaseUser.email.toLowerCase()
          );
          if (matchedSeedStudent) {
            profile = {
              id: matchedSeedStudent.id,
              username: matchedSeedStudent.rollNo || matchedSeedStudent.id,
              name: matchedSeedStudent.name,
              email: matchedSeedStudent.email,
              role: 'STUDENT',
              phone: matchedSeedStudent.mobile || '',
            };
          }
        }
      }

      if (!profile && supabaseUser.email) {
        try {
          const { data: teacherRecord } = await supabase
            .from('teachers')
            .select('id, name, email, mobile')
            .ilike('email', supabaseUser.email)
            .maybeSingle();
          if (teacherRecord) {
            profile = {
              id: teacherRecord.id,
              username: teacherRecord.email.split('@')[0],
              name: teacherRecord.name,
              email: teacherRecord.email,
              role: 'TEACHER',
              phone: teacherRecord.mobile || '',
            };
          }
        } catch {
          // Ignore
        }

        if (!profile) {
          const matchedSeedTeacher = SEED_TEACHERS.find(
            (t) => t.email && t.email.toLowerCase() === supabaseUser.email.toLowerCase()
          );
          if (matchedSeedTeacher) {
            profile = {
              id: matchedSeedTeacher.id,
              username: (matchedSeedTeacher as any).username || matchedSeedTeacher.email.split('@')[0],
              name: matchedSeedTeacher.name,
              email: matchedSeedTeacher.email,
              role: 'TEACHER',
              phone: (matchedSeedTeacher as any).mobile || '',
            };
          }
        }
      }

      if (profile && active) {
        const mustChange = Boolean(
          profile.force_password_change ?? (profile.mustChangePassword || profile.forcePasswordChange)
        );
        applyAuthenticatedUser(
          {
            id: profile.id || supabaseUser.id,
            uid: profile.id || supabaseUser.id,
            username: profile.username || supabaseUser.email?.split('@')[0] || 'user',
            name: profile.name || supabaseUser.user_metadata?.full_name || 'User',
            email: profile.email || supabaseUser.email || '',
            role: sanitizeRole(profile.role),
            phone: profile.phone || '',
            forcePasswordChange: mustChange,
            mustChangePassword: mustChange,
          },
          session.access_token
        );
      } else if (!profile && active) {
        // Strictly block unregistered external accounts
        const unregisteredEmail = supabaseUser.email || '';
        try {
          await supabase.auth.signOut();
        } catch {
          // Ignore
        }
        clearClientAuthState();
        setAuthError(
          `The Google account (${unregisteredEmail || 'unknown'}) is not registered with Sunshine Classes. Please sign in with your Roll No, Email, or Mobile, or contact the administrator.`
        );
        await writeAuditLog(
          supabaseUser.id,
          unregisteredEmail || 'unknown',
          'BLOCKED_UNAUTHORIZED_LOGIN',
          `Blocked unregistered Google account (${unregisteredEmail}).`
        );
      }
    };

    const bootstrapSession = async () => {
      try {
        // 1. Check server-verified HttpOnly session cookie first
        const res = await fetch('/api/auth/me', {
          method: 'GET',
          credentials: 'include',
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.success && data?.user && active && !isUrlRecoveryFlow()) {
            applyAuthenticatedUser({
              id: data.user.id || data.user.uid,
              uid: data.user.uid || data.user.id,
              username: data.user.username || '',
              name: data.user.name || 'User',
              email: data.user.email || '',
              role: sanitizeRole(data.user.role),
              phone: data.user.phone || '',
              forcePasswordChange: Boolean(data.user.forcePasswordChange || data.user.mustChangePassword),
              mustChangePassword: Boolean(data.user.forcePasswordChange || data.user.mustChangePassword),
            });
            setLoading(false);
            return;
          }
        }
      } catch {
        // Fall through to Supabase session check
      }

      if (isSupabaseConfigured) {
        try {
          const {
            data: { session },
          } = await supabase.auth.getSession();
          if (session) {
            await resolveSupabaseUser(session);
          }
        } catch {
          // No active Supabase session
        }
      }

      if (active) setLoading(false);
    };

    bootstrapSession();

    if (isSupabaseConfigured) {
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange(async (event: string, session: any) => {
        if (!active) return;

        if (event === 'PASSWORD_RECOVERY') {
          setIsPasswordRecovery(true);
          if (session?.access_token) {
            setCachedIdToken(session.access_token);
            setToken(session.access_token);
          }
          setLoading(false);
          return;
        }

        if (event === 'SIGNED_OUT') {
          inFlightToken = null;
          resolvedToken = null;
          setIsPasswordRecovery(false);
          try {
            const check = await fetch('/api/auth/me', { method: 'GET', credentials: 'include' });
            if (check.ok) {
              setLoading(false);
              return;
            }
          } catch {
            // Proceed to clear state if server session cannot be verified
          }
          clearClientAuthState();
          setLoading(false);
          return;
        }

        if (session && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED')) {
          if (isUrlRecoveryFlow()) {
            setIsPasswordRecovery(true);
            if (session.access_token) {
              setCachedIdToken(session.access_token);
              setToken(session.access_token);
            }
          } else {
            await resolveSupabaseUser(session);
          }
          setLoading(false);
        }
      });

      return () => {
        active = false;
        subscription.unsubscribe();
      };
    }

    return () => {
      active = false;
    };
  }, [applyAuthenticatedUser, clearClientAuthState, writeAuditLog]);

  const login = async (identifier: string, password: string, remember: boolean) => {
    const parsedId = validateLoginIdentifier(identifier);
    if (!parsedId.valid) {
      throw new AuthRequestError(parsedId.error || 'Enter a valid login ID.');
    }
    if (!password) {
      throw new AuthRequestError('Enter your password.');
    }

    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        identifier: parsedId.value,
        password,
        rememberMe: remember,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success || !data?.user) {
      throw new AuthRequestError(data?.error || 'Invalid login ID or password.', {
        status: res.status,
        code: data?.code,
        retryAfterSeconds: data?.retryAfterSeconds,
      });
    }

    const mustChange = Boolean(data.forcePasswordChange || data.mustChangePassword);
    const userObj: User = {
      id: data.user.id || data.user.uid,
      uid: data.user.uid || data.user.id,
      username: data.user.username || parsedId.value,
      name: data.user.name || 'User',
      email: data.user.email || '',
      role: sanitizeRole(data.user.role),
      phone: data.user.phone || '',
      forcePasswordChange: mustChange,
      mustChangePassword: mustChange,
      firstLogin: mustChange,
    };

    applyAuthenticatedUser(userObj, data.token || null);
    await writeAuditLog(userObj.id, userObj.username, 'USER_LOGIN', `User ${userObj.username} signed in.`);

    return {
      success: true,
      mustChangePassword: mustChange,
      user: userObj,
    };
  };

  const registerStudentUser = async (details: {
    name: string;
    username?: string;
    phone: string;
    parentName: string;
    parentMobile: string;
    email: string;
    password: string;
  }): Promise<User> => {
    const cleanName = details.name.trim();
    const cleanParentName = details.parentName.trim();
    const phoneCheck = validatePhone(details.phone);
    const parentPhoneCheck = validatePhone(details.parentMobile);
    const emailCheck = validateEmail(details.email);
    const passwordCheck = validatePassword(details.password);

    if (cleanName.length < 2) throw new AuthRequestError('Enter your full name.');
    if (cleanParentName.length < 2) throw new AuthRequestError('Enter parent or guardian full name.');
    if (!phoneCheck.valid) throw new AuthRequestError(`Student mobile: ${phoneCheck.error}`);
    if (!parentPhoneCheck.valid) throw new AuthRequestError(`Parent mobile: ${parentPhoneCheck.error}`);
    if (!emailCheck.valid) throw new AuthRequestError('A valid email address is required for account recovery.');
    if (!passwordCheck.valid) throw new AuthRequestError(passwordCheck.error || 'Choose a stronger password.');

    let cleanUsername: string | undefined;
    if (details.username && details.username.trim()) {
      const usernameCheck = validateUsername(details.username);
      if (!usernameCheck.valid) throw new AuthRequestError(usernameCheck.error || 'Choose a valid username.');
      cleanUsername = usernameCheck.normalized;
    }

    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        name: cleanName,
        username: cleanUsername,
        phone: phoneCheck.normalized,
        parentName: cleanParentName,
        parentMobile: parentPhoneCheck.normalized,
        email: emailCheck.normalized,
        password: details.password,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success || !data?.user) {
      throw new AuthRequestError(data?.error || 'Could not create your account. Please try again.', {
        status: res.status,
      });
    }

    const createdUser: User = {
      id: data.user.id || data.user.uid,
      uid: data.user.uid || data.user.id,
      username: data.user.username,
      name: data.user.name,
      email: data.user.email,
      phone: data.user.phone || phoneCheck.normalized,
      parentName: cleanParentName,
      parentMobile: parentPhoneCheck.normalized,
      role: 'STUDENT',
      status: 'ACTIVE',
      forcePasswordChange: false,
      mustChangePassword: false,
    };

    applyAuthenticatedUser(createdUser, data.token || null);
    await writeAuditLog(
      createdUser.id,
      createdUser.username,
      'STUDENT_REGISTER',
      `Student account registered for ${createdUser.name}.`
    );

    return createdUser;
  };

  const googleLogin = async (): Promise<boolean> => {
    setGoogleLoading(true);
    setAuthError(null);
    try {
      if (!isSupabaseConfigured) {
        throw new AuthRequestError(
          'Google Sign-In is not configured yet. Please sign in with your Roll No, Email, Mobile, or Username and password.'
        );
      }

      const allowedLoginPaths = new Set([
        '/login',
        '/login/student',
        '/login/admin',
        '/login/staff',
        '/login/teacher',
        '/login/reception',
        '/student/login',
        '/admin/login',
        '/teacher/login',
        '/reception/login',
      ]);
      const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/login';
      const returnPath = allowedLoginPaths.has(currentPath) ? currentPath : '/login';
      const redirectTo =
        typeof window !== 'undefined' ? `${window.location.origin}${returnPath}` : undefined;

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          skipBrowserRedirect: true,
          queryParams: {
            prompt: 'select_account',
          },
        },
      });

      if (error) {
        throw new AuthRequestError(error.message || 'Google Sign-In failed.');
      }

      if (data?.url && typeof window !== 'undefined') {
        if (window.self !== window.top) {
          let navigatedTop = false;
          try {
            window.top!.location.href = data.url;
            navigatedTop = true;
          } catch {
            navigatedTop = false;
          }
          if (!navigatedTop) {
            throw new AuthRequestError(
              'Google Sign-In cannot open inside an embedded preview frame. Please open this app in a new browser tab and try again.'
            );
          }
        } else {
          window.location.href = data.url;
        }
      } else {
        throw new AuthRequestError('Could not start Google Sign-In. Please check Supabase Google provider settings.');
      }

      return true;
    } finally {
      setGoogleLoading(false);
    }
  };

  const logout = async (): Promise<void> => {
    try {
      if (currentUser) {
        await writeAuditLog(currentUser.id, currentUser.username, 'USER_LOGOUT', `User ${currentUser.username} signed out.`);
      }
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
      if (isSupabaseConfigured) {
        await supabase.auth.signOut().catch(() => {});
      }
    } finally {
      setIsPasswordRecovery(false);
      clearClientAuthState();
    }
  };

  const changePassword = async (currentPassword: string, newPassword: string): Promise<void> => {
    if (!currentPassword) {
      throw new AuthRequestError('Enter your current password.');
    }
    const pwCheck = validatePassword(newPassword);
    if (!pwCheck.valid) {
      throw new AuthRequestError(pwCheck.error || 'Choose a stronger password.');
    }
    if (currentPassword === newPassword) {
      throw new AuthRequestError('New password must be different from your current password.');
    }

    const activeToken = token || getCachedIdToken();
    const res = await fetch('/api/auth/change-password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
      },
      credentials: 'include',
      body: JSON.stringify({ currentPassword, newPassword }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      throw new AuthRequestError(data?.error || 'Could not update your password.', {
        status: res.status,
      });
    }

    if (data.token) {
      setToken(data.token);
      setCachedIdToken(data.token);
    }

    if (currentUser) {
      const updatedUser: User = {
        ...currentUser,
        forcePasswordChange: false,
        mustChangePassword: false,
        firstLogin: false,
      };
      setCurrentUser(updatedUser);
    }

    if (isSupabaseConfigured) {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData?.session) {
          await supabase.auth.updateUser({ password: newPassword });
        }
      } catch {
        // Server sync already completed
      }
    }

    await writeAuditLog(
      currentUser?.id || 'user',
      currentUser?.username || 'user',
      'PASSWORD_CHANGE',
      'User updated their account password.'
    );
  };

  const updateProfile = async (details: {
    username: string;
    email: string;
    phone: string;
  }): Promise<User> => {
    const uCheck = validateUsername(details.username);
    if (!uCheck.valid) throw new AuthRequestError(uCheck.error || 'Invalid username.');
    const eCheck = validateEmail(details.email);
    if (!eCheck.valid) throw new AuthRequestError(eCheck.error || 'Invalid email address.');
    const pCheck = validatePhone(details.phone);
    if (!pCheck.valid) throw new AuthRequestError(pCheck.error || 'Invalid mobile number.');

    const activeToken = token || getCachedIdToken();
    const res = await fetch('/api/auth/me', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
      },
      credentials: 'include',
      body: JSON.stringify({
        username: uCheck.normalized,
        email: eCheck.normalized,
        phone: pCheck.normalized,
      }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success || !data?.user) {
      throw new AuthRequestError(data?.error || 'Failed to update profile details.', {
        status: res.status,
      });
    }

    const updatedUser: User = {
      ...(currentUser as User),
      username: data.user.username,
      email: data.user.email,
      phone: data.user.phone,
    };
    setCurrentUser(updatedUser);
    return updatedUser;
  };

  const requestPasswordReset = async (identifier: string) => {
    const parsedId = validateLoginIdentifier(identifier);
    if (!parsedId.valid) {
      throw new AuthRequestError(parsedId.error || 'Enter your Roll Number, Email, Mobile, or Username.');
    }

    const currentPath = typeof window !== 'undefined' ? window.location.pathname : '';
    const resetPath = currentPath.includes('/student')
      ? '/student/reset-password'
      : currentPath.includes('/admin')
      ? '/admin/reset-password'
      : '/reset-password';
    const redirectTo =
      typeof window !== 'undefined' ? `${window.location.origin}${resetPath}` : undefined;

    const res = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: parsedId.value, redirectTo }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      throw new AuthRequestError(
        data?.error || 'Unable to send a recovery link right now. Please try again later.',
        { status: res.status, code: data?.code }
      );
    }

    return {
      success: true,
      message:
        data.message ||
        'If an account matches those details, a password recovery link has been sent to its registered email address.',
    };
  };

  const completePasswordRecovery = async (newPassword: string) => {
    const pwCheck = validatePassword(newPassword);
    if (!pwCheck.valid) {
      throw new AuthRequestError(pwCheck.error || 'Choose a stronger password.');
    }

    if (!isSupabaseConfigured) {
      throw new AuthRequestError('Password recovery is not configured on this environment.');
    }

    const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
    const recoveryToken = sessionData?.session?.access_token || token || getCachedIdToken();
    if (sessionErr || !recoveryToken) {
      throw new AuthRequestError(
        'Your recovery link is invalid or has expired. Please request a new reset link.'
      );
    }

    // 1. Update password in Supabase Auth using the verified recovery session
    const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword });
    if (updateErr) {
      throw new AuthRequestError(
        updateErr.message || 'Unable to update your password. Please request a fresh recovery link.'
      );
    }

    // 2. Sync bcrypt password hash & clear forced-change flags on the server
    const res = await fetch('/api/auth/complete-recovery', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${recoveryToken}`,
      },
      credentials: 'include',
      body: JSON.stringify({ newPassword }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      console.warn('[AuthProvider.completePasswordRecovery] Server sync note:', data?.error);
    }

    // 3. Sign out the temporary recovery session so user signs in fresh with the new password
    try {
      await supabase.auth.signOut();
    } catch {
      // Ignore
    }
    setIsPasswordRecovery(false);
    clearClientAuthState();

    return {
      success: true,
      message: 'Your password has been updated. Please sign in with your new password.',
    };
  };

  const resetUserPassword = async (
    targetUserId: string,
    targetUsername?: string,
    newPassword?: string
  ): Promise<{ success: boolean; tempPassword?: string }> => {
    const activeToken = token || getCachedIdToken();
    const res = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
      },
      credentials: 'include',
      body: JSON.stringify({ targetUserId, targetUsername, newPassword }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      throw new AuthRequestError(data?.error || 'Failed to reset user password.');
    }

    return { success: true, tempPassword: data.tempPassword };
  };

  const unlockUserAccount = async (targetUserId: string, targetUsername?: string): Promise<void> => {
    const activeToken = token || getCachedIdToken();
    const res = await fetch('/api/auth/unlock-account', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        ...(activeToken ? { Authorization: `Bearer ${activeToken}` } : {}),
      },
      credentials: 'include',
      body: JSON.stringify({ targetUserId, targetUsername }),
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.success) {
      throw new AuthRequestError(data?.error || 'Failed to unlock account.');
    }
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        role,
        token,
        loading,
        googleLoading,
        isPasswordRecovery,
        clearPasswordRecovery,
        authError,
        clearAuthError,
        login,
        registerStudentUser,
        googleLogin,
        logout,
        changePassword,
        updateProfile,
        resetUserPassword,
        unlockUserAccount,
        requestPasswordReset,
        completePasswordRecovery,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

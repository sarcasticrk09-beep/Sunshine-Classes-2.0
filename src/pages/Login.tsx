import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  MailCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../auth/useAuth';
import { AuthRequestError } from '../auth/AuthProvider';
import SunshineLogo from '../components/SunshineLogo';
import { PasswordStrengthChecklist } from '../components/auth/PasswordStrengthChecklist';
import {
  evaluatePassword,
  normalizePhone,
  normalizeUsername,
  suggestUsername,
  validateEmail,
  validateLoginIdentifier,
  validatePassword,
  validatePhone,
  validateUsername,
} from '../utils/authValidation';

interface LoginProps {
  onBackToWebsite?: () => void;
  initialMode?: 'login' | 'register' | 'forgot-password';
}

const RESEND_COOLDOWN_SECONDS = 60;

export const Login: React.FC<LoginProps> = ({ onBackToWebsite, initialMode }) => {
  const {
    login,
    registerStudentUser,
    googleLogin,
    googleLoading,
    currentUser,
    isPasswordRecovery,
    authError,
    clearAuthError,
    changePassword,
    requestPasswordReset,
  } = useAuth();

  const location = useLocation();
  const navigate = useNavigate();

  const isStudentPortal = location.pathname.includes('/student');
  const isAdminPortal = location.pathname.includes('/admin');
  const isForgotRoute = location.pathname.includes('/forgot-password');

  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot-password'>(() => {
    if (initialMode) return initialMode;
    if (isForgotRoute) return 'forgot-password';
    return 'login';
  });

  // Keep mode synced if route changes directly to /forgot-password
  useEffect(() => {
    if (isForgotRoute) {
      setAuthMode('forgot-password');
    } else if (initialMode) {
      setAuthMode(initialMode);
    }
  }, [isForgotRoute, initialMode]);

  // Sign-in state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activationNotice, setActivationNotice] = useState(false);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);

  // Registration state
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regUsernameTouched, setRegUsernameTouched] = useState(false);
  const [regPhone, setRegPhone] = useState('');
  const [regParentName, setRegParentName] = useState('');
  const [regParentMobile, setRegParentMobile] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regLoading, setRegLoading] = useState(false);

  // Forgot-password state (Supabase Auth email recovery link)
  const [forgotIdentifier, setForgotIdentifier] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [forgotSentMessage, setForgotSentMessage] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Mandatory first-login password change state
  const [currentTempPassword, setCurrentTempPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showCurrentTemp, setShowCurrentTemp] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [forceLoading, setForceLoading] = useState(false);
  const [forceError, setForceError] = useState<string | null>(null);
  const [forceSuccess, setForceSuccess] = useState<string | null>(null);

  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    if (searchParams.get('activated') === 'true') {
      setActivationNotice(true);
      const emailParam = searchParams.get('email');
      if (emailParam) setIdentifier(emailParam);
    }

    // Surface OAuth redirect errors returned by Supabase/Google
    const hashParams = new URLSearchParams(
      (location.hash || '').startsWith('#') ? location.hash.slice(1) : location.hash
    );
    const oauthErr = searchParams.get('error') || hashParams.get('error');
    const oauthDescRaw =
      searchParams.get('error_description') || hashParams.get('error_description') || '';

    if (oauthErr || oauthDescRaw) {
      const oauthDesc = decodeURIComponent(oauthDescRaw.replace(/\+/g, ' ')).trim();
      const lower = `${oauthErr || ''} ${oauthDesc}`.toLowerCase();
      if (lower.includes('signups not allowed') || lower.includes('signup_disabled')) {
        setError(
          'Google Sign-In is blocked because new sign-ups are turned off in Supabase Authentication settings, or this email has not been added to Authentication → Users yet.'
        );
      } else if (lower.includes('redirect_uri') || lower.includes('redirect')) {
        setError(
          'Google Sign-In redirect URL is not authorized yet. Add this site’s /login URL in Supabase → Authentication → URL Configuration.'
        );
      } else if (lower.includes('access_denied')) {
        setError(oauthDesc || 'Google Sign-In was cancelled or denied.');
      } else {
        setError(oauthDesc || 'Google Sign-In could not be completed. Please try again.');
      }
      if (typeof window !== 'undefined') {
        window.history.replaceState({}, document.title, location.pathname);
      }
    }
  }, [location.search, location.hash, location.pathname]);

  useEffect(() => {
    if (authError) {
      setError(authError);
    }
  }, [authError]);

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setLockoutSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockoutSeconds]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const redirectToRoleDashboard = (userRole: string) => {
    const role = (userRole || '').toUpperCase();
    if (role === 'STUDENT') navigate('/student/dashboard');
    else if (role === 'TEACHER') navigate('/teacher/dashboard');
    else if (role === 'RECEPTIONIST' || role === 'RECEPTION') navigate('/receptionist/dashboard');
    else navigate('/admin/dashboard');
  };

  useEffect(() => {
    if (isPasswordRecovery) return;
    if (currentUser) {
      const mustUpdate = Boolean(
        currentUser.firstLogin ||
          currentUser.forcePasswordChange ||
          currentUser.mustChangePassword
      );
      if (!mustUpdate) {
        redirectToRoleDashboard(currentUser.role);
      }
    }
  }, [currentUser, isPasswordRecovery]);

  const handleClose = () => {
    if (onBackToWebsite) onBackToWebsite();
    else navigate('/');
  };

  const formatTimer = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return mins > 0 ? `${mins}:${String(secs).padStart(2, '0')}` : `${secs}s`;
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || lockoutSeconds > 0) return;
    setError(null);
    clearAuthError();

    const parsedId = validateLoginIdentifier(identifier);
    if (!parsedId.valid) {
      setError(parsedId.error || 'Enter a valid Roll Number, Email, Mobile, or Username.');
      return;
    }
    if (!password) {
      setError('Enter your account password.');
      return;
    }

    setLoading(true);
    try {
      const result = await login(parsedId.value, password, rememberMe);
      if (result.mustChangePassword) {
        setCurrentTempPassword(password);
        setPassword('');
        return;
      }
      if (result.user?.role) {
        redirectToRoleDashboard(result.user.role);
      }
    } catch (err: any) {
      if (err instanceof AuthRequestError && err.retryAfterSeconds) {
        setLockoutSeconds(err.retryAfterSeconds);
      }
      setError(err?.message || 'Invalid login ID or password.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regLoading) return;
    setError(null);

    if (regName.trim().length < 2) {
      setError('Enter your full name.');
      return;
    }
    const studentPhoneCheck = validatePhone(regPhone);
    if (!studentPhoneCheck.valid) {
      setError(`Student mobile: ${studentPhoneCheck.error}`);
      return;
    }
    const parentPhoneCheck = validatePhone(regParentMobile);
    if (!parentPhoneCheck.valid) {
      setError(`Parent mobile: ${parentPhoneCheck.error}`);
      return;
    }
    if (regParentName.trim().length < 2) {
      setError('Enter parent or guardian full name.');
      return;
    }
    const emailCheck = validateEmail(regEmail);
    if (!emailCheck.valid) {
      setError('A valid email address is required so you can recover your password if needed.');
      return;
    }
    const resolvedUsername = regUsername.trim() || suggestUsername(regName, regPhone);
    const usernameCheck = validateUsername(resolvedUsername);
    if (!usernameCheck.valid) {
      setError(usernameCheck.error || 'Choose a valid username.');
      return;
    }
    const pwCheck = validatePassword(regPassword);
    if (!pwCheck.valid) {
      setError(pwCheck.error || 'Choose a stronger password.');
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setRegLoading(true);
    try {
      await registerStudentUser({
        name: regName.trim(),
        username: usernameCheck.normalized,
        phone: studentPhoneCheck.normalized,
        parentName: regParentName.trim(),
        parentMobile: parentPhoneCheck.normalized,
        email: emailCheck.normalized,
        password: regPassword,
      });
      navigate('/student/dashboard');
    } catch (err: any) {
      setError(err?.message || 'Registration failed. Please check your details and try again.');
    } finally {
      setRegLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (forgotLoading || resendCooldown > 0) return;
    setForgotError(null);

    const parsedId = validateLoginIdentifier(forgotIdentifier);
    if (!parsedId.valid) {
      setForgotError(parsedId.error || 'Enter your Roll Number, Email, Mobile, or Username.');
      return;
    }

    setForgotLoading(true);
    try {
      const res = await requestPasswordReset(parsedId.value);
      setForgotSentMessage(res.message);
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err: any) {
      setForgotError(err?.message || 'Unable to send a recovery link right now.');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (loading || googleLoading) return;
    setError(null);
    clearAuthError();
    setLoading(true);
    try {
      await googleLogin();
    } catch (err: any) {
      setError(err?.message || 'Google Sign-In failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleForceChangeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (forceLoading) return;
    setForceError(null);
    setForceSuccess(null);

    if (!currentTempPassword) {
      setForceError('Enter your current temporary password.');
      return;
    }
    const pwCheck = validatePassword(newPassword);
    if (!pwCheck.valid) {
      setForceError(pwCheck.error || 'Password does not meet security requirements.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setForceError('New passwords do not match.');
      return;
    }

    setForceLoading(true);
    try {
      await changePassword(currentTempPassword, newPassword);
      setForceSuccess('Password updated. Opening your dashboard...');
      window.setTimeout(() => {
        if (currentUser) redirectToRoleDashboard(currentUser.role);
      }, 800);
    } catch (err: any) {
      setForceError(err?.message || 'Could not update your password.');
    } finally {
      setForceLoading(false);
    }
  };

  const regUsernamePreview = regUsernameTouched
    ? normalizeUsername(regUsername)
    : suggestUsername(regName, regPhone);
  const regUsernameValidation = regUsername.trim() ? validateUsername(regUsername) : null;
  const regPasswordEval = evaluatePassword(regPassword);
  const forcePasswordEval = evaluatePassword(newPassword);

  const isMandatoryPasswordChange = Boolean(
    !isPasswordRecovery &&
      currentUser &&
      (currentUser.firstLogin ||
        currentUser.forcePasswordChange ||
        currentUser.mustChangePassword)
  );

  const inputClass =
    'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 transition-colors disabled:opacity-60 disabled:cursor-not-allowed';

  const headingText = isMandatoryPasswordChange
    ? 'Set your new password'
    : authMode === 'forgot-password'
    ? 'Reset your password'
    : authMode === 'register'
    ? 'Create a student account'
    : isAdminPortal
    ? 'Staff sign in'
    : isStudentPortal
    ? 'Student sign in'
    : 'Sign in to Sunshine ERP';

  const subtitleText = isMandatoryPasswordChange
    ? 'Your account requires a personal password before you continue.'
    : authMode === 'forgot-password'
    ? 'Email recovery links are sent only for accounts linked with Google Sign-In.'
    : authMode === 'register'
    ? 'Choose a clean username and a strong password to access your portal.'
    : isAdminPortal
    ? 'For teachers, receptionists, and campus administrators.'
    : 'Use your Roll Number, Email, 10-digit Mobile, or Username.';

  return (
    <div
      id="auth-page-shell"
      className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center px-4 py-8 sm:px-6 font-sans"
    >
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 items-stretch bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        {/* Institutional Left Panel (Desktop) */}
        <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-slate-900 text-slate-100 p-10 border-r border-slate-800">
          <div>
            <button
              id="btn-brand-home"
              type="button"
              onClick={handleClose}
              className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 rounded-md cursor-pointer"
            >
              <SunshineLogo size={40} showText={true} />
            </button>

            <h1 className="font-display text-2xl font-semibold tracking-tight text-white mt-10 leading-snug text-balance">
              Academic records, fees, attendance, and study resources in one place.
            </h1>
            <p className="text-sm text-slate-400 mt-4 leading-relaxed max-w-sm">
              Sunshine Classes, Pihani (Hardoi) · Classes 1–10 CBSE &amp; UP Board.
            </p>
          </div>

          <div className="pt-8 border-t border-slate-800 space-y-4 text-xs text-slate-300 leading-relaxed">
            <div>
              <p className="font-semibold text-white">Flexible sign-in</p>
              <p className="text-slate-400 mt-0.5">
                Students can sign in with Roll Number, registered Email, 10-digit Mobile, or Username.
              </p>
            </div>
            <div>
              <p className="font-semibold text-white">Email recovery links</p>
              <p className="text-slate-400 mt-0.5">
                Password resets are delivered directly to your verified email address—never displayed on screen.
              </p>
            </div>
            <div>
              <p className="font-semibold text-white">Need help accessing your account?</p>
              <p className="text-slate-400 mt-0.5 tabular-nums">
                Visit the front desk or call +91 8707738284 if your email is not yet linked.
              </p>
            </div>
          </div>
        </aside>

        {/* Form Column */}
        <main className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center relative">
          <button
            id="btn-close-login"
            type="button"
            onClick={handleClose}
            aria-label="Close and return to website"
            className="absolute top-5 right-5 h-9 w-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>

          <div className="w-full max-w-md mx-auto">
            {/* Mobile Brand Lockup */}
            <div className="lg:hidden mb-6">
              <SunshineLogo size={36} showText={true} />
            </div>

            <div className="mb-6">
              <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-white text-balance">
                {headingText}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                {subtitleText}
              </p>
            </div>

            {/* Segmented Mode Switcher */}
            {!isMandatoryPasswordChange && !isAdminPortal && authMode !== 'forgot-password' && (
              <div
                role="tablist"
                aria-label="Authentication mode"
                className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg mb-6"
              >
                <button
                  id="tab-mode-login"
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'login'}
                  onClick={() => {
                    setAuthMode('login');
                    setError(null);
                  }}
                  className={`py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    authMode === 'login'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Sign in
                </button>
                <button
                  id="tab-mode-register"
                  type="button"
                  role="tab"
                  aria-selected={authMode === 'register'}
                  onClick={() => {
                    setAuthMode('register');
                    setError(null);
                  }}
                  className={`py-2 px-3 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    authMode === 'register'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Create account
                </button>
              </div>
            )}

            {/* Back link on Forgot Password */}
            {!isMandatoryPasswordChange && authMode === 'forgot-password' && (
              <button
                id="tab-return-login"
                type="button"
                onClick={() => {
                  setAuthMode('login');
                  setForgotError(null);
                  setForgotSentMessage(null);
                  if (isForgotRoute) navigate('/login');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-brand-blue dark:hover:text-amber-400 mb-6 cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to sign in
              </button>
            )}

            {/* Activation Success Banner */}
            {activationNotice && !isMandatoryPasswordChange && authMode === 'login' && (
              <div
                id="login-activation-success-alert"
                className="mb-5 p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 flex items-start justify-between gap-2 text-xs text-emerald-800 dark:text-emerald-300"
              >
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>Your email has been verified. You can sign in below.</span>
                </div>
                <button
                  id="btn-dismiss-activation-success"
                  type="button"
                  onClick={() => setActivationNotice(false)}
                  className="text-emerald-700 dark:text-emerald-300 hover:opacity-75 cursor-pointer"
                  aria-label="Dismiss notice"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Shared Error Alert */}
            {error && !isMandatoryPasswordChange && authMode !== 'forgot-password' && (
              <div
                id="login-error-alert"
                role="alert"
                className="mb-5 p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300 leading-relaxed"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span className="flex-1">{error}</span>
                {lockoutSeconds > 0 && (
                  <span className="font-mono tabular-nums font-semibold shrink-0">
                    {formatTimer(lockoutSeconds)}
                  </span>
                )}
              </div>
            )}

            {/* VIEW 1: MANDATORY FIRST-LOGIN PASSWORD CHANGE */}
            {isMandatoryPasswordChange ? (
              <form id="form-force-password-change" onSubmit={handleForceChangeSubmit} className="space-y-4">
                {forceSuccess && (
                  <div
                    id="force-pass-success-alert"
                    className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 flex items-start gap-2 text-xs text-emerald-800 dark:text-emerald-300"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{forceSuccess}</span>
                  </div>
                )}

                {forceError && (
                  <div
                    id="force-pass-error-alert"
                    role="alert"
                    className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{forceError}</span>
                  </div>
                )}

                <div>
                  <label htmlFor="force-current-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Current temporary password
                  </label>
                  <div className="relative">
                    <input
                      id="force-current-password"
                      type={showCurrentTemp ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      disabled={forceLoading}
                      value={currentTempPassword}
                      onChange={(e) => setCurrentTempPassword(e.target.value)}
                      placeholder="Enter current password"
                      className={`${inputClass} pr-10`}
                    />
                    <button
                      id="btn-toggle-force-current-pass"
                      type="button"
                      onClick={() => setShowCurrentTemp((v) => !v)}
                      aria-label={showCurrentTemp ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showCurrentTemp ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="force-new-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    New password
                  </label>
                  <div className="relative">
                    <input
                      id="force-new-password"
                      type={showNewPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      disabled={forceLoading}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className={`${inputClass} pr-10`}
                    />
                    <button
                      id="btn-toggle-force-new-pass"
                      type="button"
                      onClick={() => setShowNewPassword((v) => !v)}
                      aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <PasswordStrengthChecklist
                    password={newPassword}
                    confirmPassword={confirmNewPassword}
                    idPrefix="force-pw"
                  />
                </div>

                <div>
                  <label htmlFor="force-confirm-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Confirm new password
                  </label>
                  <div className="relative">
                    <input
                      id="force-confirm-password"
                      type={showConfirmNewPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      disabled={forceLoading}
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      placeholder="Re-enter your new password"
                      className={`${inputClass} pr-10`}
                    />
                    <button
                      id="btn-toggle-force-confirm-pass"
                      type="button"
                      onClick={() => setShowConfirmNewPassword((v) => !v)}
                      aria-label={showConfirmNewPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showConfirmNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  id="btn-force-submit"
                  type="submit"
                  disabled={forceLoading || !forcePasswordEval.isValid || newPassword !== confirmNewPassword}
                  className="w-full py-2.5 px-4 rounded-lg bg-brand-blue hover:bg-brand-blue-hover text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  {forceLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Updating password...</span>
                    </>
                  ) : (
                    <span>Save password and continue</span>
                  )}
                </button>
              </form>
            ) : authMode === 'forgot-password' ? (
              /* VIEW 2: SUPABASE AUTH EMAIL RECOVERY LINK */
              <div className="space-y-5">
                {forgotError && (
                  <div
                    id="forgot-error-alert"
                    role="alert"
                    className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300 leading-relaxed"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{forgotError}</span>
                  </div>
                )}

                {forgotSentMessage ? (
                  <div
                    id="forgot-sent-panel"
                    className="p-5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3"
                  >
                    <div className="flex items-start gap-3">
                      <MailCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      <div className="space-y-1.5 text-sm">
                        <p className="font-semibold text-slate-900 dark:text-white">
                          Check your email inbox
                        </p>
                        <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                          {forgotSentMessage}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-500 pt-1 leading-relaxed">
                          Open the link in that email to choose a new password. Also check your Spam or Promotions folder if it does not arrive within a minute.
                        </p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                      <button
                        id="btn-forgot-resend"
                        type="button"
                        disabled={resendCooldown > 0 || forgotLoading}
                        onClick={handleForgotSubmit}
                        className="text-xs font-medium text-brand-blue dark:text-amber-400 hover:underline disabled:opacity-50 disabled:no-underline disabled:cursor-not-allowed cursor-pointer tabular-nums"
                      >
                        {resendCooldown > 0
                          ? `Resend link in ${formatTimer(resendCooldown)}`
                          : 'Send recovery link again'}
                      </button>

                      <button
                        id="btn-forgot-try-different"
                        type="button"
                        onClick={() => {
                          setForgotSentMessage(null);
                          setForgotError(null);
                        }}
                        className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        Use a different ID
                      </button>
                    </div>
                  </div>
                ) : (
                  <form id="form-forgot-password" onSubmit={handleForgotSubmit} className="space-y-4">
                    <div>
                      <label htmlFor="forgot-identifier-input" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        Google Account Email
                      </label>
                      <input
                        id="forgot-identifier-input"
                        type="email"
                        required
                        autoComplete="email"
                        disabled={forgotLoading}
                        value={forgotIdentifier}
                        onChange={(e) => setForgotIdentifier(e.target.value)}
                        placeholder="you@gmail.com"
                        className={inputClass}
                      />
                    </div>

                    <button
                      id="btn-send-reset-link"
                      type="submit"
                      disabled={forgotLoading}
                      className="w-full py-2.5 px-4 rounded-lg bg-brand-blue hover:bg-brand-blue-hover text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                    >
                      {forgotLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Sending recovery link...</span>
                        </>
                      ) : (
                        <span>Send recovery link</span>
                      )}
                    </button>

                    <p id="forgot-google-only-note" className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
                      Automated email reset links work only for accounts linked with Google Sign-In. If you sign in with a Roll Number or password only, please contact the Sunshine Classes office or administrator for a password reset.
                    </p>
                  </form>
                )}
              </div>
            ) : authMode === 'register' ? (
              /* VIEW 3: STUDENT REGISTRATION */
              <form id="form-student-register" onSubmit={handleRegisterSubmit} className="space-y-3.5">
                <div>
                  <label htmlFor="reg-full-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Full name
                  </label>
                  <input
                    id="reg-full-name"
                    type="text"
                    required
                    autoComplete="name"
                    disabled={regLoading}
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="e.g. Rahul Verma"
                    className={inputClass}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-phone" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Student mobile
                    </label>
                    <input
                      id="reg-phone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      required
                      disabled={regLoading}
                      value={regPhone}
                      onChange={(e) => setRegPhone(normalizePhone(e.target.value).slice(0, 10))}
                      placeholder="10-digit number"
                      className={`${inputClass} tabular-nums`}
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-parent-mobile" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Parent mobile
                    </label>
                    <input
                      id="reg-parent-mobile"
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      required
                      disabled={regLoading}
                      value={regParentMobile}
                      onChange={(e) => setRegParentMobile(normalizePhone(e.target.value).slice(0, 10))}
                      placeholder="10-digit number"
                      className={`${inputClass} tabular-nums`}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-parent-name" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Parent or guardian name
                  </label>
                  <input
                    id="reg-parent-name"
                    type="text"
                    required
                    disabled={regLoading}
                    value={regParentName}
                    onChange={(e) => setRegParentName(e.target.value)}
                    placeholder="e.g. Ramesh Chandra Verma"
                    className={inputClass}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="reg-username" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Username
                      </label>
                      {regName.trim().length >= 2 && (
                        <button
                          id="btn-suggest-username"
                          type="button"
                          onClick={() => {
                            setRegUsername(suggestUsername(regName, regPhone));
                            setRegUsernameTouched(true);
                          }}
                          className="text-xs text-brand-blue dark:text-amber-400 hover:underline cursor-pointer"
                        >
                          Suggest
                        </button>
                      )}
                    </div>
                    <input
                      id="reg-username"
                      type="text"
                      autoComplete="username"
                      disabled={regLoading}
                      value={regUsername}
                      onChange={(e) => {
                        setRegUsernameTouched(true);
                        setRegUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''));
                      }}
                      placeholder={regUsernamePreview || 'rahul.verma'}
                      className={`${inputClass} font-mono text-xs`}
                    />
                    {regUsernameValidation && !regUsernameValidation.valid ? (
                      <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                        {regUsernameValidation.error}
                      </p>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        4–30 chars: a–z, 0–9, dot, _ or -
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                      Email address
                    </label>
                    <input
                      id="reg-email"
                      type="email"
                      autoComplete="email"
                      required
                      disabled={regLoading}
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="you@example.com"
                      className={inputClass}
                    />
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Used for password recovery links
                    </p>
                  </div>
                </div>

                <div>
                  <label htmlFor="reg-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      type={showRegPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      disabled={regLoading}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className={`${inputClass} pr-10`}
                    />
                    <button
                      id="btn-toggle-reg-pass"
                      type="button"
                      onClick={() => setShowRegPassword((v) => !v)}
                      aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showRegPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <PasswordStrengthChecklist
                    password={regPassword}
                    confirmPassword={regConfirmPassword}
                    idPrefix="reg-pw"
                  />
                </div>

                <div>
                  <label htmlFor="reg-confirm-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Confirm password
                  </label>
                  <input
                    id="reg-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    disabled={regLoading}
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className={inputClass}
                  />
                </div>

                <button
                  id="btn-submit-registration"
                  type="submit"
                  disabled={regLoading || !regPasswordEval.isValid || regPassword !== regConfirmPassword}
                  className="w-full py-2.5 px-4 rounded-lg bg-brand-blue hover:bg-brand-blue-hover text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap mt-2"
                >
                  {regLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Creating account...</span>
                    </>
                  ) : (
                    <span>Create account</span>
                  )}
                </button>
              </form>
            ) : (
              /* VIEW 4: SIGN IN */
              <div>
                <form id="form-login" onSubmit={handleLoginSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                      Roll Number, Email, Mobile, or Username
                    </label>
                    <input
                      id="auth-email"
                      type="text"
                      autoComplete="username"
                      required
                      disabled={loading || lockoutSeconds > 0}
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="e.g. SC-101, 9876543210, or name@example.com"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Password
                      </label>
                      <button
                        id="btn-forgot-password"
                        type="button"
                        onClick={() => {
                          setAuthMode('forgot-password');
                          setForgotIdentifier(identifier);
                          setForgotError(null);
                          setForgotSentMessage(null);
                        }}
                        className="text-xs font-medium text-brand-blue dark:text-amber-400 hover:underline cursor-pointer whitespace-nowrap"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        required
                        disabled={loading || lockoutSeconds > 0}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className={`${inputClass} pr-10`}
                      />
                      <button
                        id="btn-toggle-login-pass"
                        type="button"
                        disabled={loading}
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-0.5">
                    <label htmlFor="auth-remember-me" className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none">
                      <input
                        id="auth-remember-me"
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 dark:border-slate-700 accent-brand-blue cursor-pointer"
                      />
                      <span>Keep me signed in on this device</span>
                    </label>
                  </div>

                  <button
                    id="btn-auth-submit"
                    type="submit"
                    disabled={loading || lockoutSeconds > 0}
                    className="w-full py-2.5 px-4 rounded-lg bg-brand-blue hover:bg-brand-blue-hover text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Signing in...</span>
                      </>
                    ) : lockoutSeconds > 0 ? (
                      <span className="tabular-nums">Try again in {formatTimer(lockoutSeconds)}</span>
                    ) : (
                      <span>Sign in</span>
                    )}
                  </button>
                </form>

                <div className="relative flex items-center my-5">
                  <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
                  <span className="px-3 text-xs text-slate-500 dark:text-slate-400">or</span>
                  <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
                </div>

                <button
                  id="btn-google-auth"
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={loading || googleLoading}
                  className="w-full py-2.5 px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-medium transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                >
                  {googleLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-brand-blue" />
                      <span>Connecting to Google...</span>
                    </>
                  ) : (
                    <>
                      <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#EA4335"
                          d="M5.266 9.765A7.077 7.077 0 0 1 12 4.909c1.69 0 3.218.6 4.418 1.582L19.91 3C17.782 1.145 15.055 0 12 0 7.37 0 3.402 2.659 1.492 6.551l3.774 3.214z"
                        />
                        <path
                          fill="#34A853"
                          d="M16.04 15.345c-1.077.733-2.43 1.164-4.04 1.164-2.955 0-5.46-2-6.355-4.697l-3.805 3.19C3.714 20.254 7.545 23 12 23c3.082 0 5.864-1.018 7.91-2.764l-3.87-2.89z"
                        />
                        <path
                          fill="#4285F4"
                          d="M23.49 12.273c0-.818-.082-1.609-.227-2.373H12v4.509h6.464c-.277 1.482-1.114 2.736-2.373 3.582l3.87 2.891c2.264-2.091 3.53-5.173 3.53-8.609z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.685 11.812A6.974 6.974 0 0 1 5.645 10c0-.627.087-1.232.227-1.813L2.097 4.973A11.954 11.954 0 0 0 0 10c0 1.79.4 3.49 1.11 5.027l4.575-3.215z"
                        />
                      </svg>
                      <span>Continue with Google</span>
                    </>
                  )}
                </button>

                <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
                  Google Sign-In works for registered students, faculty, and staff accounts.
                </p>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

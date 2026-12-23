import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, Loader2, X } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../auth/useAuth';
import SunshineLogo from '../components/SunshineLogo';
import { PasswordStrengthChecklist } from '../components/auth/PasswordStrengthChecklist';
import { evaluatePassword, validatePassword } from '../utils/authValidation';

type RecoveryViewState = 'verifying' | 'ready' | 'invalid' | 'success';

export const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { completePasswordRecovery, isPasswordRecovery, clearPasswordRecovery } = useAuth();

  const isStudentPath = location.pathname.includes('/student/');
  const isAdminPath = location.pathname.includes('/admin/');
  const forgotRoute = isStudentPath
    ? '/student/forgot-password'
    : isAdminPath
    ? '/admin/forgot-password'
    : '/forgot-password';
  const currentResetPath = isStudentPath
    ? '/student/reset-password'
    : isAdminPath
    ? '/admin/reset-password'
    : '/reset-password';

  const [viewState, setViewState] = useState<RecoveryViewState>('verifying');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let fallbackTimer: number | undefined;

    const inspectRecoverySession = async () => {
      if (!isSupabaseConfigured) {
        if (active) {
          setError('Email password recovery is not configured on this environment yet.');
          setViewState('invalid');
        }
        return;
      }

      const hash = window.location.hash || '';
      const search = window.location.search || '';
      if (hash.includes('error_code=') || search.includes('error_code=')) {
        if (active) {
          setError('This password recovery link has expired or was already used.');
          setViewState('invalid');
        }
        return;
      }

      // Check PKCE authorization code exchange if present
      const params = new URLSearchParams(search);
      const code = params.get('code');
      if (code && supabase?.auth?.exchangeCodeForSession) {
        try {
          const { error: exErr } = await supabase.auth.exchangeCodeForSession(code);
          if (exErr) {
            if (active) {
              setError('This recovery link is invalid or has expired. Please request a new one.');
              setViewState('invalid');
            }
            return;
          }
        } catch {
          if (active) {
            setError('Could not verify your recovery link. Please request a new one.');
            setViewState('invalid');
          }
          return;
        }
      }

      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session?.access_token) {
          if (active) setViewState('ready');
          return;
        }
      } catch {
        // Wait briefly for auth state listener to finish parsing URL hash
      }

      if (isPasswordRecovery) {
        if (active) setViewState('ready');
        return;
      }

      fallbackTimer = window.setTimeout(() => {
        if (active) {
          setError('We could not find a valid recovery session. Please request a new reset link.');
          setViewState('invalid');
        }
      }, 2200);
    };

    inspectRecoverySession();

    return () => {
      active = false;
      if (fallbackTimer) window.clearTimeout(fallbackTimer);
    };
  }, [isPasswordRecovery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const pwCheck = validatePassword(newPassword);
    if (!pwCheck.valid) {
      setError(pwCheck.error || 'Choose a stronger password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      await completePasswordRecovery(newPassword);
      setViewState('success');
      if (typeof window !== 'undefined' && (window.location.hash || window.location.search)) {
        window.history.replaceState({}, document.title, currentResetPath);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to reset your password. Please request a fresh recovery link.');
    } finally {
      setSubmitting(false);
    }
  };

  const pwEval = evaluatePassword(newPassword);
  const inputClass =
    'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20 transition-colors disabled:opacity-60';

  return (
    <div
      id="reset-password-page"
      className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center px-4 py-8 font-sans"
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm relative">
        <button
          id="btn-close-reset-page"
          type="button"
          onClick={() => {
            clearPasswordRecovery();
            navigate('/');
          }}
          aria-label="Return to website"
          className="absolute top-4 right-4 h-9 w-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-6">
          <SunshineLogo size={36} showText={true} />
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 dark:text-white mt-6">
            {viewState === 'success'
              ? 'Password updated'
              : viewState === 'invalid'
              ? 'Recovery link expired'
              : 'Create a new password'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
            {viewState === 'verifying'
              ? 'Verifying your secure recovery link...'
              : viewState === 'ready'
              ? 'Enter a new strong password for your Sunshine Classes account.'
              : viewState === 'success'
              ? 'Your password has been reset. You can now sign in with your new credentials.'
              : 'For your security, recovery links expire quickly and can only be used once.'}
          </p>
        </div>

        {viewState === 'verifying' && (
          <div id="reset-verifying-state" className="py-10 flex flex-col items-center justify-center gap-3 text-sm text-slate-600 dark:text-slate-400">
            <Loader2 className="h-6 w-6 animate-spin text-brand-blue" />
            <span>Validating recovery session...</span>
          </div>
        )}

        {viewState === 'invalid' && (
          <div id="reset-invalid-state" className="space-y-4">
            {error && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300 leading-relaxed"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              id="btn-request-new-link"
              type="button"
              onClick={() => {
                clearPasswordRecovery();
                navigate(forgotRoute);
              }}
              className="w-full py-2.5 px-4 rounded-lg bg-brand-blue hover:bg-brand-blue-hover text-white text-sm font-medium transition-colors cursor-pointer"
            >
              Request a new recovery link
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                id="btn-invalid-student-login"
                type="button"
                onClick={() => {
                  clearPasswordRecovery();
                  navigate('/student/login');
                }}
                className="w-full py-2.5 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors cursor-pointer"
              >
                Student Sign In
              </button>
              <button
                id="btn-invalid-admin-login"
                type="button"
                onClick={() => {
                  clearPasswordRecovery();
                  navigate('/admin/login');
                }}
                className="w-full py-2.5 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors cursor-pointer"
              >
                Admin / Staff Sign In
              </button>
            </div>
          </div>
        )}

        {viewState === 'ready' && (
          <form id="form-reset-password-complete" onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div
                id="reset-error-alert"
                role="alert"
                className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label htmlFor="reset-new-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                New password
              </label>
              <div className="relative">
                <input
                  id="reset-new-password"
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  disabled={submitting}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter a strong new password"
                  className={`${inputClass} pr-10`}
                />
                <button
                  id="btn-toggle-reset-new"
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label={showNew ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <PasswordStrengthChecklist
                password={newPassword}
                confirmPassword={confirmPassword}
                idPrefix="reset-pw"
              />
            </div>

            <div>
              <label htmlFor="reset-confirm-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Confirm new password
              </label>
              <div className="relative">
                <input
                  id="reset-confirm-password"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  disabled={submitting}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  className={`${inputClass} pr-10`}
                />
                <button
                  id="btn-toggle-reset-confirm"
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={showConfirm ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              id="btn-submit-new-password"
              type="submit"
              disabled={submitting || !pwEval.isValid || newPassword !== confirmPassword}
              className="w-full py-2.5 px-4 rounded-lg bg-brand-blue hover:bg-brand-blue-hover text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving password...</span>
                </>
              ) : (
                <span>Update password</span>
              )}
            </button>
          </form>
        )}

        {viewState === 'success' && (
          <div id="reset-success-state" className="space-y-4">
            <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 flex items-start gap-2 text-xs text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>Your account is ready. Please sign in with your new password.</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                id="btn-reset-go-student-login"
                type="button"
                onClick={() => {
                  clearPasswordRecovery();
                  navigate('/student/login');
                }}
                className={`w-full py-2.5 px-4 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  isAdminPath
                    ? 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    : 'bg-brand-blue hover:bg-brand-blue-hover text-white'
                }`}
              >
                Student Sign In
              </button>
              <button
                id="btn-reset-go-admin-login"
                type="button"
                onClick={() => {
                  clearPasswordRecovery();
                  navigate('/admin/login');
                }}
                className={`w-full py-2.5 px-4 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  isAdminPath
                    ? 'bg-brand-blue hover:bg-brand-blue-hover text-white'
                    : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                Admin / Staff Sign In
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

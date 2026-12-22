import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Check, X, LogOut } from 'lucide-react';
import { useAuth } from '../auth/useAuth';
import { PasswordStrengthChecklist } from './auth/PasswordStrengthChecklist';
import { evaluatePassword, validatePassword } from '../utils/authValidation';

interface ForcePasswordChangeProps {
  onSuccess?: () => void;
}

export const ForcePasswordChange: React.FC<ForcePasswordChangeProps> = ({ onSuccess }) => {
  const { changePassword, logout } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const pwEval = evaluatePassword(newPassword);
  const passwordsMatch = newPassword === confirmPassword && confirmPassword !== '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!currentPassword) {
      setError('Enter your current password.');
      return;
    }

    const pwCheck = validatePassword(newPassword);
    if (!pwCheck.valid) {
      setError(pwCheck.error || 'New password does not meet the required security rules.');
      return;
    }

    if (!passwordsMatch) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await changePassword(currentPassword, newPassword);
      setSuccess(true);
      window.setTimeout(() => {
        if (onSuccess) onSuccess();
      }, 900);
    } catch (err: any) {
      setError(err?.message || 'An error occurred while updating your password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      id="force-password-change-container"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 backdrop-blur-xs p-4"
    >
      <div
        id="force-password-change-card"
        className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8"
      >
        <div className="mb-6">
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
            Update your password
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
            Set a strong personal password before opening your dashboard.
          </p>
        </div>

        {error && (
          <div
            id="change-pwd-error-banner"
            role="alert"
            className="mb-4 p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 rounded-lg text-xs flex items-start gap-2"
          >
            <X className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {success ? (
          <div id="change-pwd-success-banner" className="text-center py-6 space-y-2">
            <div className="inline-flex items-center justify-center w-11 h-11 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 rounded-full">
              <Check className="w-5 h-5" />
            </div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Password updated successfully
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Opening your dashboard...
            </p>
          </div>
        ) : (
          <form id="force-password-change-form" onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="input-current-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Current password
              </label>
              <div className="relative">
                <input
                  id="input-current-password"
                  type={showCurrent ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full pl-9 pr-10 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20"
                  placeholder="Enter current password"
                />
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <button
                  id="btn-toggle-show-current"
                  type="button"
                  onClick={() => setShowCurrent(!showCurrent)}
                  aria-label={showCurrent ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="input-new-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                New password
              </label>
              <div className="relative">
                <input
                  id="input-new-password"
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full pl-9 pr-10 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20"
                  placeholder="Create a strong password"
                />
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <button
                  id="btn-toggle-show-new"
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  aria-label={showNew ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <PasswordStrengthChecklist
                password={newPassword}
                confirmPassword={confirmPassword}
                idPrefix="force-modal-pw"
              />
            </div>

            <div>
              <label htmlFor="input-confirm-password" className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Confirm new password
              </label>
              <div className="relative">
                <input
                  id="input-confirm-password"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full pl-9 pr-10 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-brand-blue focus:ring-2 focus:ring-brand-blue/20"
                  placeholder="Re-enter new password"
                />
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <button
                  id="btn-toggle-show-confirm"
                  type="button"
                  onClick={() => setShowConfirm(!showConfirm)}
                  aria-label={showConfirm ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                id="btn-logout-cancel"
                type="button"
                onClick={() => logout()}
                className="flex-1 py-2.5 px-4 text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
              <button
                id="btn-submit-password-change"
                type="submit"
                disabled={loading || !pwEval.isValid || !passwordsMatch}
                className="flex-1 py-2.5 px-4 text-sm font-medium text-white bg-brand-blue hover:bg-brand-blue-hover disabled:opacity-50 disabled:cursor-not-allowed rounded-lg cursor-pointer"
              >
                {loading ? 'Saving...' : 'Save password'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

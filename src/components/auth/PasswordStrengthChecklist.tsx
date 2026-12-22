import React from 'react';
import { Check, Circle } from 'lucide-react';
import { evaluatePassword } from '../../utils/authValidation';

interface PasswordStrengthChecklistProps {
  password: string;
  confirmPassword?: string;
  idPrefix?: string;
}

export const PasswordStrengthChecklist: React.FC<PasswordStrengthChecklistProps> = ({
  password,
  confirmPassword,
  idPrefix = 'pw-rule',
}) => {
  const evalResult = evaluatePassword(password);
  const showConfirm = typeof confirmPassword === 'string' && confirmPassword.length > 0;
  const passwordsMatch = showConfirm && password === confirmPassword;
  const hasSpaces = /\s/.test(password);

  const barColors = [
    'bg-slate-200 dark:bg-slate-700',
    'bg-rose-500',
    'bg-amber-500',
    'bg-amber-500',
    'bg-emerald-500',
  ];

  const activeLevel = password.length === 0 ? 0 : Math.min(4, Math.max(1, evalResult.score - (evalResult.isValid ? 1 : 0)));
  const fillColor = evalResult.isValid ? 'bg-emerald-600' : barColors[activeLevel] || barColors[1];

  const labelColor =
    password.length === 0
      ? 'text-slate-400 dark:text-slate-500'
      : evalResult.isValid
      ? 'text-emerald-700 dark:text-emerald-400'
      : evalResult.score >= 3
      ? 'text-amber-700 dark:text-amber-400'
      : 'text-rose-700 dark:text-rose-400';

  const items = [
    { id: 'length', met: evalResult.minLength, text: '8 or more characters' },
    { id: 'upper', met: evalResult.uppercase, text: 'One uppercase letter (A–Z)' },
    { id: 'lower', met: evalResult.lowercase, text: 'One lowercase letter (a–z)' },
    { id: 'number', met: evalResult.number, text: 'One number (0–9)' },
    { id: 'symbol', met: evalResult.symbol && !hasSpaces, text: 'One symbol (! @ # $ %) and no spaces' },
  ];

  return (
    <div id={`${idPrefix}-checklist`} className="mt-2.5 space-y-2">
      <div className="flex items-center justify-between gap-3">
        <div className="grid flex-1 grid-cols-4 gap-1" aria-hidden="true">
          {[1, 2, 3, 4].map((segment) => (
            <div
              key={segment}
              className={`h-1 rounded-sm transition-colors duration-200 ${
                segment <= activeLevel ? fillColor : 'bg-slate-200 dark:bg-slate-800'
              }`}
            />
          ))}
        </div>
        <span className={`text-xs font-medium tabular-nums shrink-0 ${labelColor}`}>
          {password.length === 0 ? 'Strength' : evalResult.label}
        </span>
      </div>

      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-xs">
        {items.map((item) => (
          <li
            key={item.id}
            id={`${idPrefix}-${item.id}`}
            className={`flex items-center gap-1.5 transition-colors duration-150 ${
              item.met
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {item.met ? (
              <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Circle className="h-3 w-3 shrink-0 opacity-50" aria-hidden="true" />
            )}
            <span>{item.text}</span>
          </li>
        ))}
        {showConfirm && (
          <li
            id={`${idPrefix}-match`}
            className={`flex items-center gap-1.5 transition-colors duration-150 ${
              passwordsMatch
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {passwordsMatch ? (
              <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Circle className="h-3 w-3 shrink-0 opacity-70" aria-hidden="true" />
            )}
            <span>{passwordsMatch ? 'Passwords match' : 'Passwords do not match'}</span>
          </li>
        )}
      </ul>
    </div>
  );
};

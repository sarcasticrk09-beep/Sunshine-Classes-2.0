export interface PasswordEvaluation {
  minLength: boolean;
  uppercase: boolean;
  lowercase: boolean;
  number: boolean;
  symbol: boolean;
  isValid: boolean;
  score: number; // 0 to 5
  label: 'Empty' | 'Weak' | 'Fair' | 'Good' | 'Strong';
  errors: string[];
}

export const USERNAME_REGEX = /^[a-z0-9](?:[a-z0-9._-]{2,28}[a-z0-9])$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_DIGITS_REGEX = /^\d{10}$/;

const CONSECUTIVE_PUNCT_REGEX = /[._-]{2,}/;

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_POLICY_SUMMARY =
  'At least 8 characters with uppercase, lowercase, a number, and a symbol.';

export function evaluatePassword(password: string): PasswordEvaluation {
  const value = typeof password === 'string' ? password : '';
  const minLength = value.length >= PASSWORD_MIN_LENGTH;
  const uppercase = /[A-Z]/.test(value);
  const lowercase = /[a-z]/.test(value);
  const number = /[0-9]/.test(value);
  const symbol = /[^A-Za-z0-9\s]/.test(value);

  const errors: string[] = [];
  if (!minLength) errors.push(`At least ${PASSWORD_MIN_LENGTH} characters`);
  if (!uppercase) errors.push('One uppercase letter (A-Z)');
  if (!lowercase) errors.push('One lowercase letter (a-z)');
  if (!number) errors.push('One number (0-9)');
  if (!symbol) errors.push('One symbol (e.g. ! @ # $ %)');

  const score = [minLength, uppercase, lowercase, number, symbol].filter(Boolean).length;
  const isValid = score === 5 && !/\s/.test(value);
  if (/\s/.test(value)) {
    errors.push('No spaces allowed');
  }

  let label: PasswordEvaluation['label'] = 'Empty';
  if (value.length > 0) {
    if (score <= 2) label = 'Weak';
    else if (score === 3) label = 'Fair';
    else if (score === 4) label = 'Good';
    else label = isValid ? 'Strong' : 'Good';
  }

  return {
    minLength,
    uppercase,
    lowercase,
    number,
    symbol,
    isValid,
    score,
    label,
    errors,
  };
}

export function validatePassword(password: string): { valid: boolean; error?: string } {
  if (!password || typeof password !== 'string') {
    return { valid: false, error: 'Password is required.' };
  }
  if (password.length > 128) {
    return { valid: false, error: 'Password must be 128 characters or fewer.' };
  }
  if (/\s/.test(password)) {
    return { valid: false, error: 'Password cannot contain spaces.' };
  }
  const result = evaluatePassword(password);
  if (!result.isValid) {
    return {
      valid: false,
      error: `Password must include: ${result.errors.join(', ')}.`,
    };
  }
  return { valid: true };
}

export function normalizeUsername(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase();
}

export function validateUsername(raw: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = normalizeUsername(raw);
  if (!normalized) {
    return { valid: false, normalized, error: 'Username is required.' };
  }
  if (normalized.length < 4 || normalized.length > 30) {
    return {
      valid: false,
      normalized,
      error: 'Username must be between 4 and 30 characters.',
    };
  }
  if (!USERNAME_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error:
        'Use lowercase letters, numbers, dots, underscores, or hyphens, starting and ending with a letter or number.',
    };
  }
  if (CONSECUTIVE_PUNCT_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Username cannot contain consecutive dots, underscores, or hyphens.',
    };
  }
  const reserved = new Set([
    'admin',
    'administrator',
    'root',
    'system',
    'support',
    'superadmin',
    'null',
    'undefined',
    'me',
    'api',
  ]);
  if (reserved.has(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'This username is reserved. Please choose another one.',
    };
  }
  return { valid: true, normalized };
}

export function suggestUsername(name: string, phone: string): string {
  const base = String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 20);
  const digits = normalizePhone(phone).slice(-4);
  const candidate = base.length >= 3 ? (digits ? `${base}.${digits}` : base) : `student.${digits || '2026'}`;
  return candidate.replace(/[._-]{2,}/g, '.').replace(/^[._-]+|[._-]+$/g, '').slice(0, 30);
}

export function normalizePhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
}

export function validatePhone(raw: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = normalizePhone(raw);
  if (!PHONE_DIGITS_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Enter a valid 10-digit mobile number.',
    };
  }
  return { valid: true, normalized };
}

export function normalizeEmail(raw: string): string {
  return String(raw || '').trim().toLowerCase();
}

export function validateEmail(raw: string): {
  valid: boolean;
  normalized: string;
  error?: string;
} {
  const normalized = normalizeEmail(raw);
  if (!normalized || normalized.length > 254 || !EMAIL_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Enter a valid email address.',
    };
  }
  return { valid: true, normalized };
}

export type IdentifierKind = 'empty' | 'email' | 'phone' | 'roll' | 'username';

export function classifyIdentifier(raw: string): {
  kind: IdentifierKind;
  value: string;
} {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return { kind: 'empty', value: '' };

  if (trimmed.includes('@') && !trimmed.startsWith('@')) {
    return { kind: 'email', value: trimmed.toLowerCase() };
  }

  const stripped = trimmed.replace(/^@+/, '');
  const phoneCandidate = normalizePhone(stripped);
  if (/^\+?[\d\s\-()]+$/.test(stripped) && PHONE_DIGITS_REGEX.test(phoneCandidate)) {
    return { kind: 'phone', value: phoneCandidate };
  }

  if (/^[A-Za-z]{1,6}[-/]\d{1,8}([-/]\d{1,6})?$/.test(stripped)) {
    return { kind: 'roll', value: stripped.toUpperCase() };
  }

  return { kind: 'username', value: stripped.toLowerCase() };
}

export function validateLoginIdentifier(raw: string): {
  valid: boolean;
  kind: IdentifierKind;
  value: string;
  error?: string;
} {
  const classified = classifyIdentifier(raw);
  if (classified.kind === 'empty') {
    return { ...classified, valid: false, error: 'Enter your Roll Number, Email, Mobile, or Username.' };
  }
  if (classified.value.length > 254) {
    return { ...classified, valid: false, error: 'Identifier is too long.' };
  }
  if (classified.kind === 'email' && !EMAIL_REGEX.test(classified.value)) {
    return { ...classified, valid: false, error: 'Enter a valid email address.' };
  }
  return { ...classified, valid: true };
}

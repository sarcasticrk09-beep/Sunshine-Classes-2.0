import bcrypt from 'bcryptjs';
import crypto from 'crypto';

export class PasswordService {
  private static readonly SALT_ROUNDS = 10;

  /**
   * Checks whether a stored string is already a valid bcrypt hash.
   */
  public static isBcryptHash(value: string): boolean {
    return typeof value === 'string' && /^\$2[aby]\$\d{2}\$.{53}$/.test(value);
  }

  /**
   * Hashes a plain text password using bcrypt.
   */
  public static async hashPassword(password: string): Promise<string> {
    if (!password || typeof password !== 'string') {
      throw new Error('Password is required for hashing.');
    }
    return await bcrypt.hash(password, this.SALT_ROUNDS);
  }

  /**
   * Strictly compares a plain text password against a stored bcrypt hash.
   * No plaintext equality, no legacy bypasses, no dual-case shortcuts.
   */
  public static async comparePassword(password: string, storedHash: string): Promise<boolean> {
    if (!password || !storedHash || typeof password !== 'string' || typeof storedHash !== 'string') {
      return false;
    }

    if (this.isBcryptHash(storedHash)) {
      return await bcrypt.compare(password, storedHash);
    }

    return false;
  }

  /**
   * Generates a cryptographically random temporary password that satisfies
   * the 8+ character policy (uppercase, lowercase, number, and symbol).
   */
  public static generateTemporaryPassword(length: number = 12): string {
    const safeLen = Math.max(10, Math.min(32, Math.floor(length)));
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghijkmnpqrstuvwxyz';
    const digits = '23456789';
    const symbols = '!@#$%^&*?-_';
    const all = upper + lower + digits + symbols;

    const chars = [
      upper[crypto.randomInt(0, upper.length)],
      lower[crypto.randomInt(0, lower.length)],
      digits[crypto.randomInt(0, digits.length)],
      symbols[crypto.randomInt(0, symbols.length)],
    ];

    while (chars.length < safeLen) {
      chars.push(all[crypto.randomInt(0, all.length)]);
    }

    // Fisher-Yates shuffle with CSPRNG
    for (let i = chars.length - 1; i > 0; i--) {
      const j = crypto.randomInt(0, i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }

    return chars.join('');
  }
}

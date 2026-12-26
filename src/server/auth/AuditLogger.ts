export interface AuditLogMeta {
  performedBy?: string;
  ipAddress?: string;
  deviceInfo?: string;
}

function sanitizeAuditText(raw: unknown, maxLen = 500): string {
  return String(raw ?? '')
    .replace(/https?:\/\/\S+/gi, '[redacted-url]')
    .replace(/(password|token|secret|key|authorization|code)\s*[:=]\s*[^\s,;]+/gi, '$1=[redacted]')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export class AuditLogger {
  private static saveToDbFn?: (logItem: any) => Promise<void>;

  public static setDatabaseLogger(fn: (logItem: any) => Promise<void>) {
    this.saveToDbFn = fn;
  }

  public static async log(
    action: string,
    username: string,
    details: string,
    status: 'SUCCESS' | 'FAILURE' = 'SUCCESS',
    userId?: string,
    meta?: AuditLogMeta
  ) {
    const timestamp = new Date().toISOString();
    const safeAction = sanitizeAuditText(action, 150) || 'UNKNOWN';
    const safeUsername = sanitizeAuditText(username || 'system', 100) || 'system';
    const safeDetails = sanitizeAuditText(details, 1000);
    const safePerformedBy = sanitizeAuditText(meta?.performedBy || safeUsername, 150) || 'system';
    const safeIp = sanitizeAuditText(meta?.ipAddress || 'unknown', 45) || 'unknown';
    const safeDevice = sanitizeAuditText(meta?.deviceInfo || 'unknown', 250) || 'unknown';
    const safeUserId = userId ? sanitizeAuditText(userId, 128) : null;

    console.log(
      `[ERP AUDIT LOG] [${timestamp}] [${status}] User: ${safeUsername} | Action: ${safeAction} | Details: ${safeDetails}`
    );

    if (this.saveToDbFn) {
      try {
        await this.saveToDbFn({
          id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          userId: safeUserId || safeUsername || 'SYSTEM',
          user_id: safeUserId,
          username: safeUsername,
          action: safeAction,
          details: `[${status}] ${safeDetails}`,
          performedBy: safePerformedBy,
          performed_by: safePerformedBy,
          status,
          ipAddress: safeIp,
          ip_address: safeIp,
          deviceInfo: safeDevice,
          device_info: safeDevice,
          timestamp,
        });
      } catch (err: any) {
        console.warn('[AuditLogger] Failed to persist audit log to database:', err?.message);
      }
    }
  }
}

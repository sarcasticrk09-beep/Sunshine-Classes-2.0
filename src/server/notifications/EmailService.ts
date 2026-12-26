import crypto from 'crypto';
import nodemailer, { Transporter } from 'nodemailer';
import { EMAIL_REGEX } from '../../utils/authValidation';
import { upsertPrivateItem } from '../shared/privateStore';

const DEFAULT_BREVO_HOST = 'smtp-relay.brevo.com';
const DEFAULT_BREVO_PORT = 587;
export const VERIFIED_DEFAULT_SENDER_EMAIL = 'sunshineclassespihani@gmail.com';
const DEFAULT_FROM = `Sunshine Classes <${VERIFIED_DEFAULT_SENDER_EMAIL}>`;

const DEDUP_WINDOW_MS = 5 * 60 * 1000;
const recentSendMap = new Map<string, { messageId: string; sentAt: number }>();

export type EmailProvider = 'brevo_smtp' | 'brevo_api' | 'custom_smtp' | 'ethereal';

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  fromName: string;
  fromEmail: string;
  brevoApiKey: string;
  smtpConfigured: boolean;
  apiConfigured: boolean;
  configured: boolean;
}

export interface SmtpStatus {
  configured: boolean;
  smtpConfigured: boolean;
  apiConfigured: boolean;
  provider: 'brevo' | 'brevo_api' | 'custom_smtp' | 'unconfigured';
  host: string;
  port: number;
  secure: boolean;
  from: string;
  hasUser: boolean;
  hasPass: boolean;
  hasBrevoApiKey: boolean;
  etherealAllowed: boolean;
}

export interface MailAttachment {
  filename: string;
  content: string;
  contentType?: string;
}

export interface SendMailResult {
  success: boolean;
  messageId: string;
  provider: EmailProvider;
  isEthereal: boolean;
  previewUrl: string | null;
  deduplicated?: boolean;
}

export interface EmailAuditEntry {
  id: string;
  workflow: string;
  toMasked: string;
  subject: string;
  provider: string;
  status: 'SENT' | 'FAILED' | 'DEDUPLICATED' | 'SKIPPED_UNCONFIGURED';
  messageId?: string;
  error?: string;
  timestamp: string;
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function sanitizeErrorText(raw: unknown): string {
  const msg = String((raw as any)?.message || raw || 'Unknown email error');
  return msg
    .replace(/https?:\/\/\S+/gi, '[redacted-url]')
    .replace(/(token|key|pass|secret|password|authorization)=[^\s&]+/gi, '$1=[redacted]')
    .slice(0, 240);
}

function maskEmail(email: string): string {
  const trimmed = String(email || '').trim();
  const at = trimmed.indexOf('@');
  if (at <= 1) return '***';
  return `${trimmed[0]}***${trimmed.slice(at)}`;
}

function parseFromIdentity(rawFrom: string): { from: string; fromName: string; fromEmail: string } {
  const clean = sanitizeHeaderValue(rawFrom || DEFAULT_FROM);
  const match = clean.match(/^(.*?)<([^>]+)>$/);
  if (match) {
    const name = match[1].replace(/^["']|["']$/g, '').trim() || 'Sunshine Classes';
    const email = match[2].trim();
    if (EMAIL_REGEX.test(email)) {
      return { from: `${name} <${email}>`, fromName: name, fromEmail: email };
    }
  }
  if (EMAIL_REGEX.test(clean)) {
    return { from: `Sunshine Classes <${clean}>`, fromName: 'Sunshine Classes', fromEmail: clean };
  }
  return {
    from: DEFAULT_FROM,
    fromName: 'Sunshine Classes',
    fromEmail: VERIFIED_DEFAULT_SENDER_EMAIL,
  };
}

export function isValidEmailAddress(email: unknown): email is string {
  if (typeof email !== 'string') return false;
  const trimmed = email.trim();
  if (!trimmed || trimmed.length > 254 || /[\r\n]/.test(trimmed)) return false;
  return EMAIL_REGEX.test(trimmed);
}

export function getSmtpConfig(): SmtpConfig {
  const host = sanitizeHeaderValue(process.env.SMTP_HOST || DEFAULT_BREVO_HOST);
  const rawPort = parseInt(String(process.env.SMTP_PORT || DEFAULT_BREVO_PORT), 10);
  const port = Number.isFinite(rawPort) && rawPort > 0 && rawPort <= 65535 ? rawPort : DEFAULT_BREVO_PORT;
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const user = sanitizeHeaderValue(process.env.SMTP_USER || process.env.BREVO_SMTP_LOGIN || '');
  const pass = (process.env.SMTP_PASS || process.env.BREVO_SMTP_KEY || '').trim();
  const brevoApiKey = (process.env.BREVO_API_KEY || '').trim();
  const parsedFrom = parseFromIdentity(process.env.SMTP_FROM || DEFAULT_FROM);
  const smtpConfigured = Boolean(user && pass);
  const apiConfigured = Boolean(brevoApiKey);

  return {
    host,
    port,
    secure,
    user,
    pass,
    from: parsedFrom.from,
    fromName: parsedFrom.fromName,
    fromEmail: parsedFrom.fromEmail,
    brevoApiKey,
    smtpConfigured,
    apiConfigured,
    configured: smtpConfigured || apiConfigured,
  };
}

export function isSmtpConfigured(): boolean {
  return getSmtpConfig().configured;
}

export function isEtherealPermitted(): boolean {
  return process.env.NODE_ENV !== 'production' && process.env.SMTP_ALLOW_ETHEREAL === 'true';
}

export function getSmtpStatus(): SmtpStatus {
  const cfg = getSmtpConfig();
  const isBrevoHost =
    cfg.host.toLowerCase().includes('brevo.com') || cfg.host.toLowerCase().includes('sendinblue.com');
  let provider: SmtpStatus['provider'] = 'unconfigured';
  if (cfg.smtpConfigured) {
    provider = isBrevoHost ? 'brevo' : 'custom_smtp';
  } else if (cfg.apiConfigured) {
    provider = 'brevo_api';
  }
  return {
    configured: cfg.configured,
    smtpConfigured: cfg.smtpConfigured,
    apiConfigured: cfg.apiConfigured,
    provider,
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    from: cfg.from,
    hasUser: Boolean(cfg.user),
    hasPass: Boolean(cfg.pass),
    hasBrevoApiKey: cfg.apiConfigured,
    etherealAllowed: isEtherealPermitted(),
  };
}

function createTransporter(cfg: SmtpConfig): Transporter {
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    requireTLS: !cfg.secure && cfg.port === 587,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
    connectionTimeout: 12000,
    greetingTimeout: 12000,
    socketTimeout: 15000,
  });
}

function getSmtpProviderLabel(cfg: SmtpConfig): 'brevo_smtp' | 'custom_smtp' {
  return cfg.host.toLowerCase().includes('brevo.com') || cfg.host.toLowerCase().includes('sendinblue.com')
    ? 'brevo_smtp'
    : 'custom_smtp';
}

function writeEmailAudit(entry: Omit<EmailAuditEntry, 'id' | 'timestamp'>): void {
  try {
    upsertPrivateItem<EmailAuditEntry>(
      'email_audit_logs',
      {
        id: `eml-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        timestamp: new Date().toISOString(),
        ...entry,
      },
      500
    );
  } catch {
    // Non-blocking audit persistence
  }
}

function computeDedupKey(to: string, subject: string, workflow: string, explicitKey?: string): string {
  return crypto
    .createHash('sha256')
    .update(`${workflow}|${to.trim().toLowerCase()}|${subject.trim().toLowerCase()}|${explicitKey || ''}`)
    .digest('hex');
}

function checkAndPruneDedup(key: string): string | null {
  const now = Date.now();
  for (const [k, v] of recentSendMap.entries()) {
    if (now - v.sentAt > DEDUP_WINDOW_MS) {
      recentSendMap.delete(k);
    }
  }
  const hit = recentSendMap.get(key);
  return hit ? hit.messageId : null;
}

function wrapBrandedLayout(title: string, badge: string, innerHtml: string, footerNote?: string): string {
  return `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background:#1e3a8a;padding:20px 24px;text-align:center;">
        <h1 style="margin:0;color:#ffffff;font-size:20px;font-weight:800;letter-spacing:0.5px;">SUNSHINE CLASSES</h1>
        <p style="margin:4px 0 0;color:#fbbf24;font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">${escapeHtml(badge)}</p>
      </div>
      <div style="padding:24px;color:#334155;font-size:14px;line-height:1.6;">
        <h2 style="margin:0 0 14px;color:#0f172a;font-size:17px;">${escapeHtml(title)}</h2>
        ${innerHtml}
      </div>
      <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:16px 24px;text-align:center;font-size:11px;color:#64748b;line-height:1.5;">
        ${footerNote ? `<p style="margin:0 0 6px;">${escapeHtml(footerNote)}</p>` : ''}
        <p style="margin:0;font-weight:700;color:#1e3a8a;">Sunshine Classes, Mohalla Mishrana, Opp. Subhash Park, Pihani, Hardoi (UP) 241406</p>
        <p style="margin:2px 0 0;">Call: +91 8707738284 | WhatsApp: +91 9161586254 | Office Hours: 10:00 AM–7:00 PM Daily</p>
      </div>
    </div>
  `;
}

function htmlToPlainText(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|h1|h2|h3|li)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function sendViaBrevoApi(
  cfg: SmtpConfig,
  payload: {
    to: string;
    subject: string;
    html: string;
    text: string;
    attachments?: MailAttachment[];
  }
): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const body: Record<string, any> = {
      sender: { name: cfg.fromName, email: cfg.fromEmail },
      to: [{ email: payload.to }],
      subject: payload.subject,
      htmlContent: payload.html,
      textContent: payload.text,
    };
    if (Array.isArray(payload.attachments) && payload.attachments.length > 0) {
      body.attachment = payload.attachments.map((att) => ({
        name: sanitizeHeaderValue(att.filename),
        content: att.content,
      }));
    }
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'api-key': cfg.brevoApiKey,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Brevo API HTTP ${res.status}: ${sanitizeErrorText(errText)}`);
    }
    const json = (await res.json().catch(() => ({}))) as { messageId?: string };
    return String(json?.messageId || `brevo-api-${Date.now()}`);
  } finally {
    clearTimeout(timeout);
  }
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

export class EmailService {
  public static async verifyConnection(): Promise<{ ok: boolean; status: SmtpStatus; error?: string }> {
    const cfg = getSmtpConfig();
    const status = getSmtpStatus();
    if (!cfg.configured) {
      return {
        ok: false,
        status,
        error:
          'Brevo SMTP credentials (SMTP_USER and SMTP_PASS / BREVO_SMTP_KEY) or BREVO_API_KEY are not configured.',
      };
    }

    if (cfg.smtpConfigured) {
      try {
        const transporter = createTransporter(cfg);
        await transporter.verify();
        return { ok: true, status };
      } catch (err: any) {
        if (cfg.apiConfigured) {
          return {
            ok: true,
            status,
            error: `SMTP check failed (${sanitizeErrorText(err)}), but BREVO_API_KEY fallback is configured.`,
          };
        }
        return {
          ok: false,
          status,
          error: sanitizeErrorText(err) || 'SMTP handshake failed.',
        };
      }
    }

    return { ok: cfg.apiConfigured, status };
  }

  public static async sendMail(params: {
    to: string;
    subject: string;
    html: string;
    text?: string;
    workflow?: string;
    dedupKey?: string;
    attachments?: MailAttachment[];
    allowEtherealFallback?: boolean;
  }): Promise<SendMailResult> {
    if (!isValidEmailAddress(params.to)) {
      throw new Error('A valid recipient email address is required.');
    }

    const cfg = getSmtpConfig();
    const cleanSubject = sanitizeHeaderValue(params.subject);
    const cleanTo = params.to.trim();
    const workflow = sanitizeHeaderValue(params.workflow || 'GENERAL');
    const plainText = params.text || htmlToPlainText(params.html);

    const safeAttachments = Array.isArray(params.attachments)
      ? params.attachments.filter((att) => att && typeof att.filename === 'string' && typeof att.content === 'string')
      : undefined;

    // Short-window duplicate send guard
    const dedupHash = computeDedupKey(cleanTo, cleanSubject, workflow, params.dedupKey);
    const existingMessageId = checkAndPruneDedup(dedupHash);
    if (existingMessageId) {
      writeEmailAudit({
        workflow,
        toMasked: maskEmail(cleanTo),
        subject: cleanSubject,
        provider: 'dedup_cache',
        status: 'DEDUPLICATED',
        messageId: existingMessageId,
      });
      return {
        success: true,
        messageId: existingMessageId,
        provider: cfg.smtpConfigured ? getSmtpProviderLabel(cfg) : cfg.apiConfigured ? 'brevo_api' : 'ethereal',
        isEthereal: false,
        previewUrl: null,
        deduplicated: true,
      };
    }

    // 1. Primary path: Brevo / Custom SMTP with transient retry
    let lastError: unknown = null;
    if (cfg.smtpConfigured) {
      const transporter = createTransporter(cfg);
      const nodemailerAttachments = safeAttachments?.map((att) => ({
        filename: sanitizeHeaderValue(att.filename),
        content: Buffer.from(att.content, 'base64'),
        contentType: att.contentType ? sanitizeHeaderValue(att.contentType) : undefined,
      }));
      const providerLabel = getSmtpProviderLabel(cfg);

      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          const info = await transporter.sendMail({
            from: cfg.from,
            to: cleanTo,
            subject: cleanSubject,
            html: params.html,
            text: plainText,
            attachments: nodemailerAttachments,
          });
          const messageId = String(info.messageId || `smtp-${Date.now()}`);
          recentSendMap.set(dedupHash, { messageId, sentAt: Date.now() });
          writeEmailAudit({
            workflow,
            toMasked: maskEmail(cleanTo),
            subject: cleanSubject,
            provider: providerLabel,
            status: 'SENT',
            messageId,
          });
          return {
            success: true,
            messageId,
            provider: providerLabel,
            isEthereal: false,
            previewUrl: null,
          };
        } catch (err) {
          lastError = err;
          if (attempt < 2) {
            await sleep(600);
          }
        }
      }
    }

    // 2. Fallback path: Brevo HTTPS API (works even when host blocks outbound SMTP port 587)
    if (cfg.apiConfigured) {
      try {
        const messageId = await sendViaBrevoApi(cfg, {
          to: cleanTo,
          subject: cleanSubject,
          html: params.html,
          text: plainText,
          attachments: safeAttachments,
        });
        recentSendMap.set(dedupHash, { messageId, sentAt: Date.now() });
        writeEmailAudit({
          workflow,
          toMasked: maskEmail(cleanTo),
          subject: cleanSubject,
          provider: 'brevo_api',
          status: 'SENT',
          messageId,
        });
        return {
          success: true,
          messageId,
          provider: 'brevo_api',
          isEthereal: false,
          previewUrl: null,
        };
      } catch (err) {
        lastError = err;
      }
    }

    // 3. Ethereal strictly disabled in production and unless explicitly opted in for dev testing
    if (!cfg.configured && params.allowEtherealFallback && isEtherealPermitted()) {
      const testAccount = await nodemailer.createTestAccount();
      const transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: { user: testAccount.user, pass: testAccount.pass },
      });
      const info = await transporter.sendMail({
        from: `"Sunshine Classes (Demo)" <${testAccount.user}>`,
        to: cleanTo,
        subject: cleanSubject,
        html: params.html,
        text: plainText,
      });
      const messageId = String(info.messageId || '');
      const previewUrl = nodemailer.getTestMessageUrl(info) || null;
      return {
        success: true,
        messageId,
        provider: 'ethereal',
        isEthereal: true,
        previewUrl,
      };
    }

    const reason = lastError
      ? sanitizeErrorText(lastError)
      : 'Brevo SMTP credentials and BREVO_API_KEY are not configured in server environment variables.';
    writeEmailAudit({
      workflow,
      toMasked: maskEmail(cleanTo),
      subject: cleanSubject,
      provider: cfg.configured ? 'brevo_failed' : 'unconfigured',
      status: cfg.configured ? 'FAILED' : 'SKIPPED_UNCONFIGURED',
      error: reason,
    });
    throw new Error(reason);
  }

  public static buildFeeReceiptHtml(data: {
    receiptId?: string;
    date?: string;
    studentName?: string;
    className?: string;
    month?: string;
    amount?: string | number;
    paymentMethod?: string;
    transactionId?: string;
    receivedBy?: string;
  }): string {
    const safeReceiptId = escapeHtml(data.receiptId || 'N/A');
    const safeDate = escapeHtml(data.date || new Date().toISOString().split('T')[0]);
    const safeStudentName = escapeHtml(data.studentName || 'Student');
    const safeClassName = escapeHtml(data.className || 'N/A');
    const safeMonth = escapeHtml(data.month || 'Current Cycle');
    const safeAmount = escapeHtml(data.amount ?? '0');
    const safeMethod = escapeHtml(data.paymentMethod || 'Office');
    const safeTxnId = escapeHtml(data.transactionId || 'N/A');
    const safeReceivedBy = escapeHtml(data.receivedBy || 'School Office');

    const inner = `
      <div style="background:#f8fafc;padding:14px 16px;border-radius:8px;margin-bottom:16px;border-left:4px solid #d97706;">
        <table style="width:100%;border-collapse:collapse;font-size:13px;color:#334155;">
          <tr><td style="padding:4px 0;font-weight:600;">Receipt No:</td><td style="padding:4px 0;text-align:right;">${safeReceiptId}</td></tr>
          <tr><td style="padding:4px 0;font-weight:600;">Date:</td><td style="padding:4px 0;text-align:right;">${safeDate}</td></tr>
          <tr><td style="padding:4px 0;font-weight:600;">Student Name:</td><td style="padding:4px 0;text-align:right;">${safeStudentName}</td></tr>
          <tr><td style="padding:4px 0;font-weight:600;">Class / Grade:</td><td style="padding:4px 0;text-align:right;">${safeClassName}</td></tr>
        </table>
      </div>
      <div style="border:1px solid #e2e8f0;border-radius:8px;padding:14px 16px;margin-bottom:16px;">
        <table style="width:100%;border-collapse:collapse;font-size:13px;color:#334155;">
          <tr style="border-bottom:1px solid #e2e8f0;">
            <th style="padding:6px 0;text-align:left;">Description</th>
            <th style="padding:6px 0;text-align:right;">Amount</th>
          </tr>
          <tr>
            <td style="padding:10px 0;">Tuition Fee – Cycle <strong>${safeMonth}</strong></td>
            <td style="padding:10px 0;text-align:right;font-weight:700;color:#1e3a8a;font-size:15px;">₹${safeAmount}</td>
          </tr>
        </table>
      </div>
      <p style="margin:0;font-size:12px;color:#64748b;">
        <strong>Payment Method:</strong> ${safeMethod} &nbsp;|&nbsp; <strong>Ref ID:</strong> ${safeTxnId}<br/>
        <strong>Received By:</strong> ${safeReceivedBy}
      </p>
    `;
    return wrapBrandedLayout('Official Tuition Fee Receipt', 'Fee Receipt', inner, 'Thank you for your support toward excellence in education.');
  }

  public static buildFeeReminderHtml(data: {
    studentName?: string;
    className?: string;
    month?: string;
    amount?: string | number;
    dueDate?: string;
    message?: string;
  }): string {
    const safeStudentName = escapeHtml(data.studentName || 'Student');
    const safeClassName = escapeHtml(data.className || 'N/A');
    const safeMonth = escapeHtml(data.month || 'Current Cycle');
    const safeAmount = escapeHtml(data.amount ?? '0');
    const safeDueDate = data.dueDate ? escapeHtml(data.dueDate) : '';
    const customMsg = data.message ? `<p style="margin:0 0 12px;">${escapeHtml(data.message)}</p>` : '';

    const inner = `
      <p style="margin:0 0 10px;">Dear Parent,</p>
      ${customMsg || `<p style="margin:0 0 12px;">This is a gentle reminder that the tuition fee for <strong>${safeStudentName}</strong> (${safeClassName}) for <strong>${safeMonth}</strong> of <strong>₹${safeAmount}</strong> is currently pending.</p>`}
      <div style="background:#fffbeb;padding:14px 16px;border-radius:8px;border-left:4px solid #d97706;margin-bottom:14px;">
        <table style="width:100%;border-collapse:collapse;font-size:13px;color:#334155;">
          <tr><td style="padding:3px 0;font-weight:600;">Student:</td><td style="padding:3px 0;text-align:right;">${safeStudentName}</td></tr>
          <tr><td style="padding:3px 0;font-weight:600;">Class:</td><td style="padding:3px 0;text-align:right;">${safeClassName}</td></tr>
          <tr><td style="padding:3px 0;font-weight:600;">Cycle:</td><td style="padding:3px 0;text-align:right;">${safeMonth}</td></tr>
          ${safeDueDate ? `<tr><td style="padding:3px 0;font-weight:600;">Due Date:</td><td style="padding:3px 0;text-align:right;">${safeDueDate}</td></tr>` : ''}
          <tr style="border-top:1px solid #fde68a;"><td style="padding:8px 0 0;font-weight:700;color:#b45309;">Pending Dues:</td><td style="padding:8px 0 0;text-align:right;font-weight:700;color:#dc2626;font-size:15px;">₹${safeAmount}</td></tr>
        </table>
      </div>
      <p style="margin:0;">Please clear the dues at the reception desk or via your student portal.</p>
    `;
    return wrapBrandedLayout('Tuition Fee Payment Reminder', 'Fee Reminder', inner, 'If you have already paid, please disregard this reminder or share your receipt.');
  }

  public static buildAdmissionConfirmationHtml(data: {
    studentName?: string;
    className?: string;
    applicationId?: string;
    batchName?: string;
  }): string {
    const safeName = escapeHtml(data.studentName || 'Student');
    const safeClass = escapeHtml(data.className || 'N/A');
    const safeAppId = escapeHtml(data.applicationId || 'N/A');
    const safeBatch = escapeHtml(data.batchName || 'Will be confirmed at desk');
    const inner = `
      <p style="margin:0 0 12px;">Dear Parent / ${safeName},</p>
      <p style="margin:0 0 14px;">Your admission application with Sunshine Classes has been received. Our admissions team will reach out shortly to confirm batch timing and onboarding.</p>
      <div style="background:#f8fafc;padding:14px 16px;border-radius:8px;border-left:4px solid #d97706;">
        <table style="width:100%;border-collapse:collapse;font-size:13px;color:#334155;">
          <tr><td style="padding:3px 0;font-weight:600;">Reference ID:</td><td style="padding:3px 0;text-align:right;">${safeAppId}</td></tr>
          <tr><td style="padding:3px 0;font-weight:600;">Student Name:</td><td style="padding:3px 0;text-align:right;">${safeName}</td></tr>
          <tr><td style="padding:3px 0;font-weight:600;">Class:</td><td style="padding:3px 0;text-align:right;">${safeClass}</td></tr>
          <tr><td style="padding:3px 0;font-weight:600;">Preferred Batch:</td><td style="padding:3px 0;text-align:right;">${safeBatch}</td></tr>
        </table>
      </div>
    `;
    return wrapBrandedLayout('Admission Application Received', 'Admissions', inner);
  }

  public static buildStaffAlertHtml(data: {
    title: string;
    summary: string;
    referenceId: string;
    timestamp: string;
  }): string {
    const inner = `
      <p style="margin:0 0 12px;">${escapeHtml(data.summary)}</p>
      <p style="margin:0;font-size:12px;color:#64748b;">Reference ID: ${escapeHtml(data.referenceId)} &nbsp;|&nbsp; ${escapeHtml(data.timestamp)}</p>
    `;
    return wrapBrandedLayout(data.title, 'Staff Alert', inner, 'Internal notification for authorized Sunshine Classes staff.');
  }

  public static async sendAccountActivationEmail(params: {
    to: string;
    name?: string;
    activationUrl: string;
  }): Promise<SendMailResult> {
    const safeName = escapeHtml(params.name || 'Student');
    const safeUrl = escapeHtml(params.activationUrl);
    const inner = `
      <p style="margin:0 0 12px;">Hello ${safeName},</p>
      <p style="margin:0 0 18px;">Please verify your email address and activate your Sunshine Classes account using the button below:</p>
      <div style="text-align:center;margin:22px 0;">
        <a href="${safeUrl}" style="background:#d97706;color:#ffffff;padding:12px 24px;text-decoration:none;border-radius:8px;font-weight:700;display:inline-block;">Activate Account</a>
      </div>
      <p style="margin:0;font-size:12px;color:#64748b;word-break:break-all;">Or open this link:<br/><a href="${safeUrl}" style="color:#1e3a8a;">${safeUrl}</a></p>
    `;
    const linkDedupKey = crypto.createHash('sha256').update(params.activationUrl).digest('hex');
    return EmailService.sendMail({
      to: params.to,
      subject: 'Verify & Activate Your Sunshine Classes Account',
      workflow: 'ACCOUNT_ACTIVATION',
      dedupKey: linkDedupKey,
      html: wrapBrandedLayout('Welcome to Sunshine Classes', 'Account Activation', inner, 'This activation link expires in 24 hours.'),
      text: `Hello ${params.name || 'Student'}, activate your Sunshine Classes account: ${params.activationUrl}\n\nThis link expires in 24 hours.`,
    });
  }

  public static async sendPasswordRecoveryEmail(params: {
    to: string;
    name?: string;
    recoveryUrl: string;
  }): Promise<SendMailResult> {
    const safeName = escapeHtml(params.name || 'User');
    const safeUrl = escapeHtml(params.recoveryUrl);
    const inner = `
      <p style="margin:0 0 12px;">Hello ${safeName},</p>
      <p style="margin:0 0 18px;">We received a request to reset the password for your Sunshine Classes account. Click below to choose a new password:</p>
      <div style="text-align:center;margin:22px 0;">
        <a href="${safeUrl}" style="background:#1e3a8a;color:#ffffff;padding:12px 24px;text-decoration:none;border-radius:8px;font-weight:700;display:inline-block;">Reset Password</a>
      </div>
      <p style="margin:0;font-size:12px;color:#64748b;word-break:break-all;">Or copy this link into your browser:<br/><a href="${safeUrl}" style="color:#1e3a8a;">${safeUrl}</a></p>
    `;
    const linkDedupKey = crypto.createHash('sha256').update(params.recoveryUrl).digest('hex');
    return EmailService.sendMail({
      to: params.to,
      subject: 'Reset Your Sunshine Classes Password',
      workflow: 'PASSWORD_RESET',
      dedupKey: linkDedupKey,
      html: wrapBrandedLayout('Password Reset Request', 'Account Security', inner, 'If you did not request a password reset, you can safely ignore this email.'),
      text: `Hello ${params.name || 'User'}, reset your Sunshine Classes password here: ${params.recoveryUrl}\n\nIf you did not request this, you can safely ignore this email.`,
    });
  }
}

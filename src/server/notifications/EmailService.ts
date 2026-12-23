import nodemailer, { Transporter } from 'nodemailer';
import { EMAIL_REGEX } from '../../utils/authValidation';

const DEFAULT_BREVO_HOST = 'smtp-relay.brevo.com';
const DEFAULT_BREVO_PORT = 587;
const DEFAULT_FROM = 'Sunshine Classes <no-reply@sunshineclasses.net>';

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  configured: boolean;
}

export interface SmtpStatus {
  configured: boolean;
  provider: 'brevo' | 'custom_smtp' | 'unconfigured';
  host: string;
  port: number;
  secure: boolean;
  from: string;
  hasUser: boolean;
  hasPass: boolean;
}

export interface MailAttachment {
  filename: string;
  content: string;
  contentType?: string;
}

export interface SendMailResult {
  success: boolean;
  messageId: string;
  provider: 'brevo' | 'custom_smtp' | 'ethereal';
  isEthereal: boolean;
  previewUrl: string | null;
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
  const from = sanitizeHeaderValue(process.env.SMTP_FROM || DEFAULT_FROM);
  const configured = Boolean(user && pass);

  return { host, port, secure, user, pass, from, configured };
}

export function isSmtpConfigured(): boolean {
  return getSmtpConfig().configured;
}

export function getSmtpStatus(): SmtpStatus {
  const cfg = getSmtpConfig();
  const isBrevo = cfg.host.toLowerCase().includes('brevo.com') || cfg.host.toLowerCase().includes('sendinblue.com');
  return {
    configured: cfg.configured,
    provider: cfg.configured ? (isBrevo ? 'brevo' : 'custom_smtp') : 'unconfigured',
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    from: cfg.from,
    hasUser: Boolean(cfg.user),
    hasPass: Boolean(cfg.pass),
  };
}

function createTransporter(cfg: SmtpConfig): Transporter {
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass,
    },
    connectionTimeout: 12000,
    greetingTimeout: 12000,
    socketTimeout: 15000,
  });
}

function getProviderLabel(cfg: SmtpConfig): 'brevo' | 'custom_smtp' {
  return cfg.host.toLowerCase().includes('brevo.com') || cfg.host.toLowerCase().includes('sendinblue.com')
    ? 'brevo'
    : 'custom_smtp';
}

export class EmailService {
  public static async verifyConnection(): Promise<{ ok: boolean; status: SmtpStatus; error?: string }> {
    const cfg = getSmtpConfig();
    const status = getSmtpStatus();
    if (!cfg.configured) {
      return {
        ok: false,
        status,
        error: 'SMTP credentials (SMTP_USER and SMTP_PASS / BREVO_SMTP_KEY) are not configured in environment variables.',
      };
    }

    try {
      const transporter = createTransporter(cfg);
      await transporter.verify();
      return { ok: true, status };
    } catch (err: any) {
      return {
        ok: false,
        status,
        error: err?.message || 'SMTP handshake failed.',
      };
    }
  }

  public static async sendMail(params: {
    to: string;
    subject: string;
    html: string;
    text?: string;
    attachments?: MailAttachment[];
    allowEtherealFallback?: boolean;
  }): Promise<SendMailResult> {
    if (!isValidEmailAddress(params.to)) {
      throw new Error('A valid recipient email address is required.');
    }

    const cfg = getSmtpConfig();
    const cleanSubject = sanitizeHeaderValue(params.subject);
    const cleanTo = params.to.trim();

    let transporter: Transporter;
    let from = cfg.from;
    let isEthereal = false;
    let provider: 'brevo' | 'custom_smtp' | 'ethereal' = getProviderLabel(cfg);

    if (cfg.configured) {
      transporter = createTransporter(cfg);
    } else if (params.allowEtherealFallback) {
      console.warn('[EmailService] SMTP credentials not configured. Using Ethereal demo mailbox.');
      isEthereal = true;
      provider = 'ethereal';
      const testAccount = await nodemailer.createTestAccount();
      transporter = nodemailer.createTransport({
        host: 'smtp.ethereal.email',
        port: 587,
        secure: false,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
      from = `"Sunshine Classes (Demo)" <${testAccount.user}>`;
    } else {
      throw new Error('Brevo SMTP credentials are not configured in environment variables.');
    }

    const safeAttachments = Array.isArray(params.attachments)
      ? params.attachments
          .filter((att) => att && typeof att.filename === 'string' && typeof att.content === 'string')
          .map((att) => ({
            filename: sanitizeHeaderValue(att.filename),
            content: Buffer.from(att.content, 'base64'),
            contentType: att.contentType ? sanitizeHeaderValue(att.contentType) : undefined,
          }))
      : undefined;

    const info = await transporter.sendMail({
      from,
      to: cleanTo,
      subject: cleanSubject,
      html: params.html,
      text: params.text,
      attachments: safeAttachments,
    });

    const previewUrl = isEthereal ? nodemailer.getTestMessageUrl(info) || null : null;
    return {
      success: true,
      messageId: String(info.messageId || ''),
      provider,
      isEthereal,
      previewUrl,
    };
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

    return `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h1 style="color: #1e3a8a; margin: 0; font-size: 22px; font-weight: 800;">SUNSHINE CLASSES</h1>
          <p style="color: #d97706; font-size: 11px; font-weight: 700; margin: 4px 0 0 0; letter-spacing: 1px; text-transform: uppercase;">Excellence in Education</p>
        </div>

        <div style="background-color: #f8fafc; padding: 16px; border-radius: 8px; margin-bottom: 18px; border-left: 4px solid #d97706;">
          <h2 style="margin: 0 0 10px 0; font-size: 15px; color: #1e293b;">Official Tuition Fee Receipt</h2>
          <table style="width: 100%; border-collapse: collapse; font-size: 13px; color: #475569;">
            <tr>
              <td style="padding: 4px 0; font-weight: 600;">Receipt No:</td>
              <td style="padding: 4px 0; text-align: right;">${safeReceiptId}</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; font-weight: 600;">Date:</td>
              <td style="padding: 4px 0; text-align: right;">${safeDate}</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; font-weight: 600;">Student Name:</td>
              <td style="padding: 4px 0; text-align: right;">${safeStudentName}</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; font-weight: 600;">Class / Grade:</td>
              <td style="padding: 4px 0; text-align: right;">${safeClassName}</td>
            </tr>
          </table>
        </div>

        <div style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 18px;">
          <table style="width: 100%; border-collapse: collapse; font-size: 13px; color: #475569;">
            <tr style="border-bottom: 1px solid #e2e8f0;">
              <th style="padding: 8px 0; text-align: left; color: #334155;">Description</th>
              <th style="padding: 8px 0; text-align: right; color: #334155;">Amount</th>
            </tr>
            <tr>
              <td style="padding: 10px 0;">Tuition Fee - Cycle <strong>${safeMonth}</strong></td>
              <td style="padding: 10px 0; text-align: right; font-weight: 700; color: #1e3a8a; font-size: 15px;">₹${safeAmount}</td>
            </tr>
          </table>
        </div>

        <table style="width: 100%; border-collapse: collapse; font-size: 12px; color: #64748b; margin-bottom: 18px;">
          <tr>
            <td><strong>Payment Method:</strong> ${safeMethod}</td>
            <td style="text-align: right;"><strong>Ref / Transaction ID:</strong> ${safeTxnId}</td>
          </tr>
          <tr>
            <td colspan="2" style="padding-top: 8px;"><strong>Received By:</strong> ${safeReceivedBy}</td>
          </tr>
        </table>

        <div style="border-top: 1px solid #e2e8f0; padding-top: 14px; text-align: center; font-size: 11px; color: #94a3b8; line-height: 1.5;">
          <p style="margin: 0;">Thank you for your support toward excellence in education.</p>
          <p style="margin: 4px 0 0 0; font-weight: 600; color: #475569;">Sunshine Classes, Pihani, Hardoi, UP, India</p>
          <p style="margin: 2px 0 0 0;">WhatsApp: +91 9161586254 | Call: +91 8707738284</p>
        </div>
      </div>
    `;
  }

  public static buildFeeReminderHtml(data: {
    studentName?: string;
    className?: string;
    month?: string;
    amount?: string | number;
  }): string {
    const safeStudentName = escapeHtml(data.studentName || 'Student');
    const safeClassName = escapeHtml(data.className || 'N/A');
    const safeMonth = escapeHtml(data.month || 'Current Cycle');
    const safeAmount = escapeHtml(data.amount ?? '0');

    return `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: auto; padding: 24px; border: 1px solid #fecaca; border-radius: 12px; background-color: #ffffff;">
        <div style="text-align: center; margin-bottom: 20px;">
          <h1 style="color: #1e3a8a; margin: 0; font-size: 22px; font-weight: 800;">SUNSHINE CLASSES</h1>
          <p style="color: #d97706; font-size: 11px; font-weight: 700; margin: 4px 0 0 0; letter-spacing: 1px; text-transform: uppercase;">Excellence in Education</p>
        </div>

        <div style="background-color: #fffbeb; padding: 16px; border-radius: 8px; margin-bottom: 18px; border-left: 4px solid #f59e0b;">
          <h2 style="margin: 0 0 10px 0; font-size: 15px; color: #b45309;">Tuition Fee Payment Reminder</h2>
          <p style="font-size: 14px; color: #475569; line-height: 1.5; margin: 0 0 12px 0;">Dear Parent,</p>
          <p style="font-size: 14px; color: #475569; line-height: 1.5; margin: 0 0 12px 0;">
            This is a reminder that the tuition fee for <strong>${safeStudentName}</strong> (${safeClassName}) for the cycle <strong>${safeMonth}</strong> of <strong>₹${safeAmount}</strong> is currently outstanding.
          </p>
          <p style="font-size: 14px; color: #475569; line-height: 1.5; margin: 0;">
            Please complete the payment at your earliest convenience at the reception desk or online.
          </p>
        </div>

        <div style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 18px; background-color: #f8fafc;">
          <table style="width: 100%; border-collapse: collapse; font-size: 13px; color: #475569;">
            <tr>
              <td style="padding: 4px 0; font-weight: 600;">Student Name:</td>
              <td style="padding: 4px 0; text-align: right;">${safeStudentName}</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; font-weight: 600;">Class / Grade:</td>
              <td style="padding: 4px 0; text-align: right;">${safeClassName}</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; font-weight: 600;">Pending Month:</td>
              <td style="padding: 4px 0; text-align: right;">${safeMonth}</td>
            </tr>
            <tr style="border-top: 1px solid #e2e8f0;">
              <td style="padding: 8px 0; font-weight: 700; color: #b45309;">Pending Dues:</td>
              <td style="padding: 8px 0; text-align: right; font-weight: 700; color: #dc2626; font-size: 16px;">₹${safeAmount}</td>
            </tr>
          </table>
        </div>

        <div style="border-top: 1px solid #e2e8f0; padding-top: 14px; text-align: center; font-size: 11px; color: #94a3b8; line-height: 1.5;">
          <p style="margin: 0;">If you have already paid, please ignore this email or present your previous receipt.</p>
          <p style="margin: 4px 0 0 0; font-weight: 600; color: #475569;">Sunshine Classes, Pihani, Hardoi, UP, India</p>
          <p style="margin: 2px 0 0 0;">WhatsApp: +91 9161586254 | Call: +91 8707738284</p>
        </div>
      </div>
    `;
  }

  public static async sendAccountActivationEmail(params: {
    to: string;
    name?: string;
    activationUrl: string;
  }): Promise<SendMailResult> {
    const safeName = escapeHtml(params.name || 'Student');
    const safeUrl = escapeHtml(params.activationUrl);
    return EmailService.sendMail({
      to: params.to,
      subject: 'Verify & Activate Your Sunshine Classes Account',
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
          <h2 style="color: #1e3a8a; margin-top: 0;">Welcome to Sunshine Classes</h2>
          <p style="color: #475569; line-height: 1.5;">Hello ${safeName},</p>
          <p style="color: #475569; line-height: 1.5;">Please click the button below to verify your email address and activate your account:</p>
          <div style="text-align: center; margin: 24px 0;">
            <a href="${safeUrl}" style="background-color: #d97706; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: 600; display: inline-block;">Activate Account</a>
          </div>
          <p style="color: #64748b; font-size: 12px; line-height: 1.4; word-break: break-all;">Or open this link in your browser:<br/><a href="${safeUrl}" style="color: #1e3a8a;">${safeUrl}</a></p>
          <p style="color: #94a3b8; font-size: 11px; margin-top: 20px;">This link expires in 24 hours.</p>
        </div>
      `,
      text: `Hello ${params.name || 'Student'}, activate your Sunshine Classes account: ${params.activationUrl}`,
    });
  }

  public static async sendPasswordRecoveryEmail(params: {
    to: string;
    name?: string;
    recoveryUrl: string;
  }): Promise<SendMailResult> {
    const safeName = escapeHtml(params.name || 'User');
    const safeUrl = escapeHtml(params.recoveryUrl);
    return EmailService.sendMail({
      to: params.to,
      subject: 'Reset Your Sunshine Classes Password',
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
          <div style="text-align: center; margin-bottom: 20px;">
            <h1 style="color: #1e3a8a; margin: 0; font-size: 22px; font-weight: 800;">SUNSHINE CLASSES</h1>
            <p style="color: #d97706; font-size: 11px; font-weight: 700; margin: 4px 0 0 0; letter-spacing: 1px; text-transform: uppercase;">Account Security</p>
          </div>
          <h2 style="color: #0f172a; font-size: 17px; margin: 0 0 12px 0;">Password Reset Request</h2>
          <p style="color: #475569; font-size: 14px; line-height: 1.5; margin: 0 0 12px 0;">Hello ${safeName},</p>
          <p style="color: #475569; font-size: 14px; line-height: 1.5; margin: 0 0 20px 0;">
            We received a request to reset the password for your Sunshine Classes account. Click the button below to choose a new password.
          </p>
          <div style="text-align: center; margin: 24px 0;">
            <a href="${safeUrl}" style="background-color: #1e3a8a; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: 600; display: inline-block;">Reset Password</a>
          </div>
          <p style="color: #64748b; font-size: 12px; line-height: 1.4; word-break: break-all;">Or copy and paste this link in your browser:<br/><a href="${safeUrl}" style="color: #1e3a8a;">${safeUrl}</a></p>
          <p style="color: #94a3b8; font-size: 11px; line-height: 1.5; margin-top: 20px; border-top: 1px solid #e2e8f0; padding-top: 12px;">
            If you did not request a password reset, you can safely ignore this email. Your password will remain unchanged.
          </p>
        </div>
      `,
      text: `Hello ${params.name || 'User'}, reset your Sunshine Classes password here: ${params.recoveryUrl}\n\nIf you did not request this, you can safely ignore this email.`,
    });
  }
}

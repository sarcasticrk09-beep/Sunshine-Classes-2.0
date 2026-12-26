import { FeeReminder } from '../../types';
import { EmailService, isSmtpConfigured, isValidEmailAddress } from './EmailService';

export interface NotificationSendResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export interface NotificationProvider {
  getChannel(): 'MANUAL' | 'WHATSAPP' | 'EMAIL' | 'SMS' | 'PUSH';
  send(reminder: FeeReminder, templateText?: string, meta?: { recipientEmail?: string }): Promise<NotificationSendResult>;
}

/**
 * Default implementation for Sunshine ERP FM-005.
 * Handles manual reminders safely without external dependencies.
 */
export class ManualNotificationProvider implements NotificationProvider {
  public getChannel(): 'MANUAL' | 'WHATSAPP' | 'EMAIL' | 'SMS' | 'PUSH' {
    return 'MANUAL';
  }

  public async send(reminder: FeeReminder): Promise<NotificationSendResult> {
    return {
      success: true,
      messageId: `NOTIF-MANUAL-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
    };
  }
}

/**
 * Real transactional email provider backed by Brevo SMTP / HTTPS API.
 * Reports honest failure when unconfigured or when recipient email is missing.
 */
export class EmailNotificationProvider implements NotificationProvider {
  public getChannel(): 'MANUAL' | 'WHATSAPP' | 'EMAIL' | 'SMS' | 'PUSH' {
    return 'EMAIL';
  }

  public async send(
    reminder: FeeReminder,
    templateText?: string,
    meta?: { recipientEmail?: string }
  ): Promise<NotificationSendResult> {
    if (!isSmtpConfigured()) {
      return {
        success: false,
        error: 'Brevo SMTP / API credentials are not configured on the server.'
      };
    }

    const to = meta?.recipientEmail || '';
    if (!isValidEmailAddress(to)) {
      return {
        success: false,
        error: 'Student/parent email address is missing or invalid.'
      };
    }

    try {
      const html = EmailService.buildFeeReminderHtml({
        studentName: reminder.studentName,
        className: reminder.className,
        month: reminder.billingMonth,
        amount: reminder.amount,
        dueDate: reminder.dueDate,
        message: templateText || reminder.message,
      });
      const result = await EmailService.sendMail({
        to,
        subject: `Sunshine Classes – Tuition Fee Reminder (${reminder.billingMonth})`,
        html,
        text: templateText || reminder.message,
        workflow: 'FEE_REMINDER',
        dedupKey: reminder.stageKey || reminder.reminderId,
      });
      return {
        success: true,
        messageId: result.messageId,
      };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Failed to dispatch reminder email.',
      };
    }
  }
}

/**
 * Provider Registry for extensible multi-channel notifications.
 */
export class NotificationProviderFactory {
  private static providers: Map<string, NotificationProvider> = new Map();

  static {
    const manualProvider = new ManualNotificationProvider();
    const emailProvider = new EmailNotificationProvider();
    this.providers.set('MANUAL', manualProvider);
    this.providers.set('WHATSAPP', manualProvider);
    this.providers.set('EMAIL', emailProvider);
    this.providers.set('SMS', manualProvider);
    this.providers.set('PUSH', manualProvider);
  }

  public static registerProvider(provider: NotificationProvider) {
    this.providers.set(provider.getChannel(), provider);
  }

  public static getProvider(channel: 'MANUAL' | 'WHATSAPP' | 'EMAIL' | 'SMS' | 'PUSH'): NotificationProvider {
    return this.providers.get(channel) || this.providers.get('MANUAL')!;
  }
}

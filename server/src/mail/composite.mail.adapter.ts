import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AppEnv } from '../config/env.validation';
import type { MailAdapter, MailMessage } from './mail.types';
import { SmtpMailAdapter } from './smtp.mail.adapter';

export function parseFromAddress(from: string): { name: string; email: string } {
  const trimmed = from.trim();
  const match = trimmed.match(/^(.*)<([^>]+)>$/);
  if (match) {
    const rawName = (match[1] ?? '').trim().replace(/^["']|["']$/g, '');
    const email = (match[2] ?? '').trim();
    return {
      name: rawName || 'Smart Garden',
      email,
    };
  }
  return {
    name: 'Smart Garden',
    email: trimmed,
  };
}

@Injectable()
export class CompositeMailAdapter implements MailAdapter {
  private readonly logger = new Logger(CompositeMailAdapter.name);
  private readonly brevoApiKey: string;
  private readonly resendApiKey: string;
  private readonly from: string;

  constructor(
    config: ConfigService<AppEnv, true>,
    private readonly smtp: SmtpMailAdapter,
  ) {
    this.brevoApiKey = config.get('BREVO_API_KEY', { infer: true }).trim();
    this.resendApiKey = config.get('RESEND_API_KEY', { infer: true }).trim();
    this.from = config.get('EMAIL_FROM', { infer: true }).trim();

    if (this.brevoApiKey) {
      this.logger.log('Mail transport: Brevo HTTPS API');
    } else if (this.resendApiKey) {
      this.logger.log('Mail transport: Resend HTTPS API');
    } else {
      this.logger.log('Mail transport: SMTP');
    }
  }

  async send(message: MailMessage): Promise<void> {
    if (this.brevoApiKey) {
      await this.sendViaBrevo(message);
      return;
    }
    if (this.resendApiKey) {
      await this.sendViaResend(message);
      return;
    }
    await this.smtp.send(message);
  }

  private async sendViaBrevo(message: MailMessage): Promise<void> {
    const sender = parseFromAddress(this.from);
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': this.brevoApiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender,
        to: [{ email: message.to }],
        subject: message.subject,
        htmlContent: message.html,
        textContent: message.text,
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Brevo API error ${res.status}: ${body || res.statusText}`);
    }
  }

  private async sendViaResend(message: MailMessage): Promise<void> {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: this.from,
        to: [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
      }),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new Error(`Resend API error ${res.status}: ${body || res.statusText}`);
    }
  }
}


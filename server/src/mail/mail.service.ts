import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import type { AppEnv } from '../config/env.validation';
import { MAIL_ADAPTER, type MailAdapter } from './mail.types';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly apiUrl: string;
  private readonly isDev: boolean;

  constructor(
    @Inject(MAIL_ADAPTER) private readonly adapter: MailAdapter,
    config: ConfigService<AppEnv, true>,
  ) {
    this.apiUrl = config.get('API_URL', { infer: true }).replace(/\/$/, '');
    this.isDev = config.get('NODE_ENV', { infer: true }) === 'development';
  }

  async sendEmailVerification(to: string, name: string, token: string): Promise<boolean> {
    const link = `${this.apiUrl}/api/v1/auth/verify-email?token=${encodeURIComponent(token)}`;
    if (this.isDev) {
      this.logger.log(`[dev] Email verification link for ${to}: ${link}`);
      await this.appendLocalDevCode('EMAIL_VERIFY_LINK', to, link);
    }
    return this.safeSend({
      to,
      subject: 'Підтвердження акаунту — Smart Garden',
      text: `Вітаємо, ${name}!\n\nЩоб підтвердити вашу пошту та активувати акаунт у Smart Garden, перейдіть за посиланням:\n${link}\n\nЯкщо ви не реєструвалися — просто ігноруйте цей лист.`,
      html: `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;line-height:1.55;color:#16241B;max-width:520px;margin:0 auto;padding:24px;background:#F6FAF6;border-radius:16px;border:1px solid #D8E6DC"><h2 style="margin:0 0 12px;color:#1B5E38">Вітаємо, ${escapeHtml(name)}! 🌱</h2><p style="margin:0 0 18px;color:#33443A">Дякуємо за реєстрацію у <strong>Smart Garden</strong>. Щоб активувати ваш акаунт, натисніть кнопку нижче:</p><p style="margin:0 0 22px;text-align:center"><a href="${link}" style="display:inline-block;background:#2F8F57;color:#FFFFFF;text-decoration:none;font-weight:700;font-size:16px;padding:14px 28px;border-radius:12px">Підтвердити акаунт</a></p><p style="margin:0 0 8px;font-size:13px;color:#5A6B60">Якщо кнопка не відкривається, скопіюйте це посилання в браузер:</p><p style="margin:0 0 18px;font-size:12px;word-break:break-all"><a href="${link}" style="color:#1B5E38">${escapeHtml(link)}</a></p><p style="margin:0;font-size:12px;color:#5A6B60">Посилання працює як на телефоні, так і на компʼютері. Якщо ви не реєструвалися — просто ігноруйте лист.</p></div>`,
      devLink: link,
    });
  }

  async sendPasswordReset(to: string, name: string, token: string): Promise<boolean> {
    if (this.isDev) {
      this.logger.log(`[dev] Password reset code for ${to}: ${token}`);
      await this.appendLocalDevCode('PASSWORD_RESET', to, token);
    }
    return this.safeSend({
      to,
      subject: 'Код для відновлення пароля — Smart Garden',
      text: `Вітаємо, ${name}!\n\nВаш 6-символьний код для зміни пароля у Smart Garden: ${token}\n\nВведіть його у додатку, щоб встановити новий пароль. Якщо ви не надсилали запит — просто ігноруйте лист.`,
      html: `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Arial,sans-serif;line-height:1.55;color:#16241B;max-width:520px;margin:0 auto;padding:24px;background:#F6FAF6;border-radius:16px;border:1px solid #D8E6DC"><h2 style="margin:0 0 12px;color:#1B5E38">Відновлення пароля</h2><p style="margin:0 0 14px;color:#33443A">Вітаємо, ${escapeHtml(name)}! Ваш 6-символьний код для зміни пароля у <strong>Smart Garden</strong>:</p><p style="margin:0 0 18px;text-align:center"><span style="font-family:monospace;font-size:28px;font-weight:700;letter-spacing:6px;background:#EAF6EE;color:#1B5E38;padding:12px 22px;border-radius:12px;border:1px solid #2F8F57;display:inline-block">${escapeHtml(token)}</span></p><p style="margin:0;font-size:13px;color:#5A6B60">Введіть цей код у додатку Smart Garden, щоб встановити новий пароль. Якщо ви не надсилали запит — просто ігноруйте лист.</p></div>`,
    });
  }

  private async appendLocalDevCode(kind: string, to: string, code: string): Promise<void> {
    try {
      const logPath = path.resolve(process.cwd(), 'dev-codes.log');
      const line = `[${new Date().toISOString()}] ${kind} | ${to} | КОД: ${code}\n`;
      await fs.appendFile(logPath, line, 'utf8');
    } catch {
      // Ignore file write errors in read-only environments.
    }
  }

  private async safeSend(message: {
    to: string;
    subject: string;
    text: string;
    html: string;
    devLink?: string;
  }): Promise<boolean> {
    try {
      await this.adapter.send(message);
      return true;
    } catch (error) {
      // Do not fail auth flows on SMTP outages; log for ops.
      this.logger.warn(
        `Email not delivered (${message.subject}): ${error instanceof Error ? error.message : 'unknown'}`,
      );
      if (this.isDev && message.devLink) {
        this.logger.warn(`[dev] SMTP unavailable — use this link manually: ${message.devLink}`);
      }
      return false;
    }
  }
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

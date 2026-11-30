import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

export interface EmailSendResult {
  delivered: boolean;
  configured: boolean;
  message: string;
}

export function isSmtpConfigured(): boolean {
  return Boolean(env.smtp.host && env.smtp.user && env.smtp.pass);
}

export async function sendTransactionalEmail(input: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<EmailSendResult> {
  if (!isSmtpConfigured()) {
    return {
      delivered: false,
      configured: false,
      message:
        'SMTP delivery is not configured (set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM in .env).',
    };
  }

  const transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.port === 465,
    auth: {
      user: env.smtp.user,
      pass: env.smtp.pass,
    },
  });

  await transporter.sendMail({
    from: env.smtp.from,
    to: input.to,
    subject: input.subject,
    text: input.text,
    html: input.html,
  });

  return {
    delivered: true,
    configured: true,
    message: `Email delivered to ${input.to}`,
  };
}

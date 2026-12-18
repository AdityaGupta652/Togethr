import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

export interface EmailSendResult {
  delivered: boolean;
  mode: 'smtp' | 'unconfigured';
}

function isSmtpConfigured(): boolean {
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
}

export async function sendVerificationEmail(
  recipientEmail: string,
  rawToken: string,
): Promise<EmailSendResult> {
  const verifyUrl = `${env.APP_BASE_URL}/auth?mode=verify&token=${encodeURIComponent(rawToken)}`;

  if (!isSmtpConfigured()) {
    if (env.NODE_ENV !== 'test') {
      console.info(
        `[TOGETHR Email] SMTP not configured. Verification link for ${recipientEmail}: ${verifyUrl}`,
      );
    }
    return { delivered: false, mode: 'unconfigured' };
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });

  await transporter.sendMail({
    from: env.EMAIL_FROM,
    to: recipientEmail,
    subject: 'Verify your TOGETHR email address',
    text: `Welcome to TOGETHR!\n\nVerify your email address by visiting:\n${verifyUrl}\n\nThis link expires in 24 hours.`,
    html: `<p>Welcome to <strong>TOGETHR</strong>!</p><p>Verify your email address using the link below (expires in 24 hours):</p><p><a href="${verifyUrl}">${verifyUrl}</a></p>`,
  });

  return { delivered: true, mode: 'smtp' };
}

export async function sendPasswordResetEmail(
  recipientEmail: string,
  rawToken: string,
): Promise<EmailSendResult> {
  const resetUrl = `${env.APP_BASE_URL}/auth?mode=reset&token=${encodeURIComponent(rawToken)}`;

  if (!isSmtpConfigured()) {
    if (env.NODE_ENV !== 'test') {
      console.info(
        `[TOGETHR Email] SMTP not configured. Password reset link for ${recipientEmail}: ${resetUrl}`,
      );
    }
    return { delivered: false, mode: 'unconfigured' };
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });

  await transporter.sendMail({
    from: env.EMAIL_FROM,
    to: recipientEmail,
    subject: 'Reset your TOGETHR password',
    text: `Reset your TOGETHR password by visiting:\n${resetUrl}\n\nThis link expires in 1 hour. If you did not request this, you can safely ignore this email.`,
    html: `<p>Reset your <strong>TOGETHR</strong> password using the link below (expires in 1 hour):</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
  });

  return { delivered: true, mode: 'smtp' };
}

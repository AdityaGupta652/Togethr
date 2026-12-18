import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),
  APP_BASE_URL: z.string().default('http://localhost:5173'),

  DB_HOST: z.string().default('localhost'),
  DB_PORT: z.coerce.number().int().positive().default(3306),
  DB_USER: z.string().default('togethr_app'),
  DB_PASSWORD: z.string().default(''),
  DB_NAME: z.string().default('togethr_db'),
  DB_SSL: z
    .string()
    .optional()
    .default('false')
    .transform((v) => v.toLowerCase() === 'true'),
  SQLITE_PATH: z.string().default('./data/togethr.db'),

  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default('dev_only_access_secret_replace_in_production_32chars'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default('dev_only_refresh_secret_replace_in_production_32chars'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),

  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(''),

  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  EMAIL_FROM: z.string().default('noreply@togethr.app'),

  MEDIA_SIGNING_SECRET: z
    .string()
    .min(16)
    .default('dev_only_media_signing_secret_replace_in_prod'),
  MAX_UPLOAD_MB: z.coerce.number().int().positive().max(100).default(25),

  LIVEKIT_URL: z.string().optional().default(''),
  LIVEKIT_API_KEY: z.string().optional().default(''),
  LIVEKIT_API_SECRET: z.string().optional().default(''),

  VAPID_PUBLIC_KEY: z.string().optional().default(''),
  VAPID_PRIVATE_KEY: z.string().optional().default(''),
  VAPID_SUBJECT: z.string().default('mailto:support@togethr.app'),

  SERVE_FRONTEND: z
    .string()
    .optional()
    .default('true')
    .transform((v) => v.toLowerCase() === 'true'),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Environment validation failed');
}

export const env = parsed.data;

if (env.NODE_ENV === 'production') {
  if (
    env.JWT_ACCESS_SECRET.startsWith('dev_only_') ||
    env.JWT_REFRESH_SECRET.startsWith('dev_only_')
  ) {
    throw new Error('Production deployment requires explicit JWT_ACCESS_SECRET and JWT_REFRESH_SECRET');
  }
}

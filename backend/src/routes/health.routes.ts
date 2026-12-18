import { Router } from 'express';
import { testDatabaseConnection } from '../config/database.js';
import { env } from '../config/env.js';
import { isLiveKitConfigured } from '../services/livekit.service.js';

export const healthRouter = Router();

healthRouter.get('/health', async (_req, res) => {
  const dbConnected = await testDatabaseConnection();
  res.status(dbConnected ? 200 : 503).json({
    success: true,
    data: {
      service: 'togethr-backend',
      status: dbConnected ? 'healthy' : 'degraded',
      database: dbConnected ? 'connected (sqlite)' : 'disconnected',
      features: {
        openRegistration: true,
        smtpConfigured: Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS),
        googleOAuthConfigured: Boolean(env.GOOGLE_CLIENT_ID),
        livekitConfigured: isLiveKitConfigured(),
      },
    },
  });
});

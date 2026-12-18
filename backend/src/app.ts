import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import { apiRateLimiter } from './middleware/rateLimit.middleware.js';
import { v1Router } from './routes/index.js';

export function createApp() {
  const app = express();

  // Trust Cloudflare / reverse proxy headers (X-Forwarded-For, X-Forwarded-Proto)
  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
          mediaSrc: ["'self'", 'blob:', 'https:'],
          connectSrc: ["'self'", 'ws:', 'wss:', 'https:'],
          frameSrc: ["'self'", 'https:', 'blob:'],
        },
      },
    }),
  );

  const allowedOrigins = env.CLIENT_ORIGIN.split(',').map((origin) => origin.trim());
  app.use((req, res, next) => {
    const selfOrigin = req.get('host') ? `${req.protocol}://${req.get('host')}` : '';
    cors({
      origin: (reqOrigin, cb) => {
        if (!reqOrigin || allowedOrigins.includes(reqOrigin) || (selfOrigin && reqOrigin === selfOrigin)) {
          cb(null, true);
          return;
        }
        cb(new Error('Not allowed by CORS'));
      },
      credentials: true,
    })(req, res, next);
  });
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use('/api', apiRateLimiter);

  app.use('/api/v1', v1Router);

  // Serve built React PWA from ../frontend/dist when available (enables single-origin Cloudflare Tunnel)
  const frontendDistDir = path.resolve(process.cwd(), '..', 'frontend', 'dist');
  const frontendIndexPath = path.join(frontendDistDir, 'index.html');
  if (env.SERVE_FRONTEND && env.NODE_ENV !== 'test' && fs.existsSync(frontendIndexPath)) {
    app.use(express.static(frontendDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
        next();
        return;
      }
      res.sendFile(frontendIndexPath);
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

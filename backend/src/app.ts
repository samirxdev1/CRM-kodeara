import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import { config } from './config';
import { httpLogger } from './utils/logger';
import { errorHandler } from './middleware/errorHandler';
import { standardRateLimiter } from './middleware/rateLimiter';
import { requireAuth } from './middleware/auth';
import { AppError } from './errors';
import { isDbConnected } from './db';
import { apiRouter } from './routes';

export function createApp(): express.Application {
  const app = express();

  // 1. Trust proxy on Render/cloud load balancers
  app.set('trust proxy', 1);

  // 2. Security headers
  app.use(helmet());

  // 3. CORS configuration
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
        if (!origin) return callback(null, true);
        if (
          config.allowedOrigins.includes(origin) ||
          (!config.isProd && origin.includes('localhost'))
        ) {
          return callback(null, true);
        }
        return callback(new AppError(403, 'FORBIDDEN', `Origin '${origin}' not allowed by CORS`));
      },
      allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key', 'X-Request-Id'],
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      credentials: true,
    }),
  );

  // 4. Compression
  app.use(compression());

  // 5. Request logging
  app.use(httpLogger);

  // 6. Fast Health Checks (public, never touches database)
  app.get('/health', (_req, res) => {
    res.status(200).json({
      ok: true,
      data: {
        status: 'ok',
        uptime: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
      },
    });
  });

  // DB Health Check (founder/admin only)
  app.get('/health/db', requireAuth, (req, res) => {
    if (
      req.user?.role !== 'founder' &&
      req.user?.role !== 'admin' &&
      req.user?.role !== 'cofounder'
    ) {
      throw AppError.forbidden('Only founders and administrators can check database status');
    }
    res.status(200).json({
      ok: true,
      data: {
        connected: isDbConnected(),
      },
    });
  });

  // 7. Body Parsers: 2 MB limit for settings routes (logos), 1 MB for all other routes
  app.use('/api/v1/settings', express.json({ limit: '2mb' }));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // 8. General Rate Limiter on API routes
  app.use('/api/v1', standardRateLimiter);

  // 9. Mount API v1 routes
  app.use('/api/v1', apiRouter);

  // 10. Fallback 404 for undefined routes
  app.use((_req, _res, next) => {
    next(AppError.notFound('The requested endpoint was not found on this server'));
  });

  // 11. Centralized Error Handler
  app.use(errorHandler);

  return app;
}

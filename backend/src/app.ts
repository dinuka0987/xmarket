import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';
import { config, db } from './config/index.js';
import { AppError } from './utils/errors.js';
import { authRouter } from './routes/auth.js';
import { resources } from './routes/resources.js';
import { marketRouter } from './routes/market.js';
import { aiRouter } from './routes/ai.js';
import swaggerUi from 'swagger-ui-express';
import { openapi } from './openapi.js';
import { fileURLToPath } from 'node:url';
export function createApp(
  frontendDirectory = config.SERVE_FRONTEND === 'true' ||
  (config.NODE_ENV === 'production' && config.SERVE_FRONTEND !== 'false')
    ? fileURLToPath(new URL('../../frontend/dist/', import.meta.url))
    : undefined,
) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.TRUST_PROXY);
  app.use(
    helmet({
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      contentSecurityPolicy:
        config.NODE_ENV === 'production'
          ? {
              directives: {
                defaultSrc: ["'self'"],
                scriptSrc: ["'self'", 'https://apis.google.com'],
                styleSrc: ["'self'", "'unsafe-inline'"],
                imgSrc: ["'self'", 'data:', 'https:'],
                connectSrc: [
                  "'self'",
                  config.APP_ORIGIN.replace(/^http/, 'ws'),
                  'https://identitytoolkit.googleapis.com',
                  'https://securetoken.googleapis.com',
                  'https://www.googleapis.com',
                  'https://*.firebaseapp.com',
                  ...(process.env.VITE_FIREBASE_AUTH_DOMAIN
                    ? ['https://' + process.env.VITE_FIREBASE_AUTH_DOMAIN]
                    : []),
                ],
                frameSrc: [
                  'https://*.firebaseapp.com',
                  ...(process.env.VITE_FIREBASE_AUTH_DOMAIN
                    ? ['https://' + process.env.VITE_FIREBASE_AUTH_DOMAIN]
                    : []),
                ],
                objectSrc: ["'none'"],
                frameAncestors: ["'none'"],
              },
            }
          : false,
    }),
  );
  app.use(cors({ origin: config.APP_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '32kb' }));
  app.use(cookieParser());
  app.use(
    '/api',
    rateLimit({
      windowMs: 60000,
      limit: 120,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: { message: 'Too many requests. Please wait a minute and try again.' } },
    }),
  );
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', (req, _res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.get('origin') !== config.APP_ORIGIN)
      return next(new AppError(403, 'Request origin is not allowed.'));
    next();
  });
  app.get('/api/health', (_req, res) =>
    res.json({
      data: {
        status: 'ok',
        marketConfigured: !!process.env.FINNHUB_API_KEY,
        historyConfigured: !!process.env.TWELVE_DATA_API_KEY,
        aiConfigured: !!(process.env.AI_PROVIDER === 'gemini'
          ? process.env.GEMINI_API_KEY
          : process.env.OPENAI_API_KEY),
      },
    }),
  );
  app.get('/api/ready', async (_req, res) => {
    await db.$queryRaw`SELECT 1`;
    res.json({ data: { status: 'ready' } });
  });
  if (
    config.ENABLE_API_DOCS === 'true' ||
    (config.NODE_ENV !== 'production' && config.ENABLE_API_DOCS !== 'false')
  ) {
    app.get('/api/openapi.json', (_req, res) => res.json(openapi));
    app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi));
  }
  app.use('/api/auth', authRouter);
  app.use('/api', marketRouter);
  app.use('/api/ai', aiRouter);
  app.use('/api', resources);
  app.use('/api', (_req, _res, next) =>
    next(new AppError(404, 'This information could not be found.')),
  );
  if (frontendDirectory) {
    app.use(
      '/assets',
      express.static(frontendDirectory + '/assets', { maxAge: '1y', immutable: true }),
    );
    app.use(express.static(frontendDirectory, { index: false, maxAge: 0 }));
    app.get('/{*path}', (req, res, next) => {
      if (req.path === '/ws' || (!req.path.startsWith('/stocks/') && /\.[^/]+$/.test(req.path)))
        return next();
      res.set('Cache-Control', 'no-store');
      res.sendFile('index.html', { root: frontendDirectory });
    });
  }
  app.use((_req, _res, next) => next(new AppError(404, 'Endpoint not found')));
  app.use(((
    error: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    if (error instanceof SyntaxError && 'status' in error && error.status === 400)
      return res.status(400).json({ error: { message: 'Request body must contain valid JSON.' } });
    if (error instanceof ZodError)
      return res.status(400).json({
        error: {
          message: 'Please check the information you entered.',
          ...(config.NODE_ENV === 'production' ? {} : { details: error.flatten() }),
        },
      });
    if (error instanceof AppError)
      return res.status(error.status).json({ error: { message: error.message } });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
      return res.status(409).json({ error: { message: 'This record already exists.' } });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034')
      return res.status(409).json({ error: { message: 'Concurrent update. Please retry.' } });
    console.error('Request failed:', error instanceof Error ? error.name : 'UnknownError');
    res.status(500).json({
      error: {
        message: 'XMarket could not complete your request. Please try again shortly.',
      },
    });
  }) as express.ErrorRequestHandler);
  return app;
}
export const app = createApp();

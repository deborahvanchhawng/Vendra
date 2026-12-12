import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { env } from './config/env.js';
import { UPLOADS_DIR } from './middleware/upload.js';
import { errorHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/dashboard.js';
import productRoutes from './routes/products.js';
import conversationRoutes from './routes/conversations.js';
import orderRoutes from './routes/orders.js';
import taskRoutes from './routes/tasks.js';
import shoppingRoutes from './routes/shopping.js';
import analyticsRoutes from './routes/analytics.js';
import settingsRoutes from './routes/settings.js';
import webhookRoutes from './routes/webhooks.js';
import internalAiRoutes from './routes/internalAi.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIST = path.resolve(__dirname, '../../frontend/dist');
const FRONTEND_INDEX = path.join(FRONTEND_DIST, 'index.html');

export function createApp() {
  const app = express();

  // Behind Railway/Render/Vercel every request arrives from the load balancer.
  // Without trusting its header req.ip is the proxy, so the rate limiter would
  // put every user in the same bucket.
  const rawTrustProxy = String(env.trustProxy).trim();
  if (rawTrustProxy !== '') {
    app.set('trust proxy', /^\d+$/.test(rawTrustProxy) ? Number(rawTrustProxy) : rawTrustProxy);
  } else if (env.nodeEnv === 'production') {
    app.set('trust proxy', 1);
  }


  const allowedOrigins = String(env.corsOrigin || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.use(cors(allowedOrigins.length ? { origin: allowedOrigins } : {}));

  // Keep the raw body for webhooks so they can verify their signature. Parsing
  // it only on those routes avoids buffering a large body on every request.
  const keepRawBody = (req, _res, buf) => {
    req.rawBody = buf;
  };
  app.use('/api/webhooks', express.json({ limit: '5mb', verify: keepRawBody }));
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      setHeaders: (res) => {
        // Never let a browser sniff an upload into an executable document type.
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );

  app.get('/api/health', (_req, res) => {
    const dbUp = mongoose.connection.readyState === 1;
    res.status(dbUp ? 200 : 503).json({
      status: dbUp ? 'ok' : 'degraded',
      database: dbUp ? 'up' : 'down',
      service: 'Vendra AutoCommerce Backend API',
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/products', productRoutes);
  app.use('/api/conversations', conversationRoutes);
  app.use('/api/orders', orderRoutes);
  app.use('/api/tasks', taskRoutes);
  app.use('/api/shopping', shoppingRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/webhooks', webhookRoutes);
  app.use('/api/internal', internalAiRoutes);

  if (fs.existsSync(FRONTEND_INDEX)) {
    app.use(express.static(FRONTEND_DIST));
    app.get(/^\/(?!api(?:\/|$)|uploads(?:\/|$)).*/, (_req, res) => {
      res.sendFile(FRONTEND_INDEX);
    });
  }

  app.use((req, res) => {
    res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
  });

  app.use(errorHandler);
  return app;
}

import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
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

export function createApp() {
  const app = express();

  const allowedOrigins = String(env.corsOrigin || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.use(cors(allowedOrigins.length ? { origin: allowedOrigins } : {}));

  // Keep the raw body so webhooks can verify their signature.
  app.use(
    express.json({
      limit: '5mb',
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      },
    })
  );
  app.use(express.urlencoded({ extended: true }));
  app.use('/uploads', express.static(UPLOADS_DIR));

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

  app.use((req, res) => {
    res.status(404).json({ error: `Route not found: ${req.method} ${req.originalUrl}` });
  });

  app.use(errorHandler);
  return app;
}

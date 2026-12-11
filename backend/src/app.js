import express from 'express';
import cors from 'cors';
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

  app.use(cors());
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use('/uploads', express.static(UPLOADS_DIR));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'Vendra AutoCommerce Backend API' });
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

  app.use(errorHandler);
  return app;
}

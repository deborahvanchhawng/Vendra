import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { seedDemoBusinessIfEmpty, shouldSeedDemoData } from './services/seedService.js';
import {
  releaseExpiredOrders,
  startReservationExpirySweeper,
} from './services/inventoryService.js';

async function start() {
  const dbInfo = await connectDatabase();
  console.log(`[Database] Connected (${dbInfo.mode})`);

  if (shouldSeedDemoData()) {
    await seedDemoBusinessIfEmpty();
    console.log('[Seed] Verified sample business & demo credentials');
  } else {
    console.log(
      '[Seed] Demo seeding disabled (production). No demo credentials were created. Set SEED_DEMO=true to override.'
    );
  }
  console.log('[Seed] Verified sample business & demo credentials');

  const releasedCount = (await releaseExpiredOrders()).length;
  if (releasedCount > 0) {
    console.log(`[Expiry] Released stock for ${releasedCount} expired order(s)`);
  }
  startReservationExpirySweeper();
  console.log('[Expiry] Reservation sweeper started (every 5 minutes)');

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`[Vendra API] Running on http://localhost:${env.port}`);
  });

  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[Vendra API] ${signal} received. Closing server.`);

    // Force an exit if the server does not close in time.
    const forceExit = setTimeout(() => {
      console.error('[Vendra API] Shutdown timed out.');
      process.exit(1);
    }, 10000);
    forceExit.unref();

    server.close(async () => {
      try {
        await disconnectDatabase();
      } catch (err) {
        console.error('[Vendra API] Database disconnect failed:', err.message);
      }
      clearTimeout(forceExit);
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { seedDemoBusinessIfEmpty } from './services/seedService.js';

async function start() {
  const dbInfo = await connectDatabase();
  console.log(`[Database] Connected (${dbInfo.mode})`);

  await seedDemoBusinessIfEmpty();
  console.log('[Seed] Verified sample business & demo credentials');

  const app = createApp();
  app.listen(env.port, () => {
    console.log(`[Vendra API] Running on http://localhost:${env.port}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

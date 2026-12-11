import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer = null;

export async function connectDatabase(customUri) {
  const uri = customUri ?? env.mongoUri;

  if (uri) {
    await mongoose.connect(uri);
    return { mode: 'external', uri };
  }

  const { MongoMemoryServer } = await import('mongodb-memory-server');
  memoryServer = await MongoMemoryServer.create({
    instance: {
      dbName: 'vendra_autocommerce',
    },
  });
  const memUri = memoryServer.getUri();
  await mongoose.connect(memUri);
  return { mode: 'memory-server', uri: memUri };
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

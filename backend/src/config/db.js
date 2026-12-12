import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer = null;

export async function connectDatabase(customUri) {
  const uri = customUri ?? env.mongoUri;

  // An in-memory database loses every write on restart. Never fall back to it
  // in production: fail loudly instead of serving traffic from a scratch DB.
  if (!uri && env.nodeEnv === 'production') {
    throw new Error(
      'MONGODB_URI is required in production. Refusing to start on an in-memory database that would lose all data on restart.'
    );
  }

  if (uri) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
    } catch (err) {
      const hint =
        'Check that this host IP is allowed in MongoDB Atlas: Network Access -> IP Access List. ' +
        'Render does not use a fixed IP, so add 0.0.0.0/0 for a demo, or use a paid static IP.';
      throw new Error(`MongoDB connection failed. ${hint} Cause: ${err.message}`, { cause: err });
    }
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

import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

let memoryServer: { getUri: () => string; stop: () => Promise<boolean> } | null = null;

export async function connectDatabase(overrideUri?: string): Promise<string> {
  mongoose.set('strictQuery', true);

  let uri = overrideUri ?? env.mongoUri;

  if (!uri && (env.useInMemoryDb || env.nodeEnv === 'test')) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const persistDev = !overrideUri && env.nodeEnv !== 'test';

    if (persistDev) {
      const dbPath = path.resolve(env.uploadDir, '../.mongo-data');
      fs.mkdirSync(dbPath, { recursive: true });
      try {
        const server = await MongoMemoryServer.create({
          instance: { dbName: 'sahayak_ai', dbPath, storageEngine: 'wiredTiger' },
        });
        memoryServer = server;
        uri = server.getUri();
        logger.info(`Running with persistent local MongoDB at ${dbPath}. Set MONGODB_URI for external MongoDB.`);
      } catch (err) {
        logger.warn(`Could not start persistent local MongoDB (${(err as Error).message}); falling back to ephemeral in-memory DB.`);
        const server = await MongoMemoryServer.create({
          instance: { dbName: 'sahayak_ai' },
        });
        memoryServer = server;
        uri = server.getUri();
      }
    } else {
      const server = await MongoMemoryServer.create({
        instance: { dbName: 'sahayak_ai' },
      });
      memoryServer = server;
      uri = server.getUri();
      logger.warn('Running with in-memory MongoDB instance (data resets when server stops). Set MONGODB_URI for persistence.');
    }
  }

  if (!uri) {
    throw new Error('MONGODB_URI is not set. Configure MONGODB_URI in server/.env or set USE_IN_MEMORY_DB=true.');
  }

  await mongoose.connect(uri);
  logger.info(`MongoDB connected (${mongoose.connection.name})`);
  return uri;
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

import mongoose, { ClientSession } from 'mongoose';
import { config } from './config';
import { logger } from './utils/logger';

let isConnected = false;
let isReplicaSet = false;

export async function connectDB(): Promise<typeof mongoose> {
  if (isConnected && mongoose.connection.readyState === 1) {
    return mongoose;
  }

  const maxAttempts = 6;
  const initialDelay = 1000;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      logger.info({ attempt }, 'Attempting MongoDB connection...');
      await mongoose.connect(config.mongoUri, {
        dbName: config.dbName,
        serverSelectionTimeoutMS: 10000,
        connectTimeoutMS: 10000,
      });

      isConnected = true;
      logger.info('Connected to MongoDB successfully');

      // Check if replica set is supported for transactions
      try {
        const adminDb = mongoose.connection.db?.admin();
        if (adminDb) {
          const status = await adminDb.command({ replSetGetStatus: 1 });
          isReplicaSet = Boolean(status && status.ok);
        }
      } catch {
        // Not a replica set (standalone or restricted permissions)
        isReplicaSet = false;
      }

      if (!isReplicaSet) {
        logger.warn(
          'MongoDB is running without a replica set. Transactions will fall back to non-transactional execution.',
        );
      }

      return mongoose;
    } catch (err) {
      logger.error({ err, attempt }, 'MongoDB connection attempt failed');
      if (attempt === maxAttempts) {
        logger.fatal('Could not connect to MongoDB after maximum retries. Exiting process.');
        process.exit(1);
      }
      const delay = initialDelay * Math.pow(1.5, attempt - 1);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw new Error('Failed to connect to MongoDB');
}

export async function closeDB(): Promise<void> {
  if (isConnected || mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    isConnected = false;
    logger.info('MongoDB connection closed');
  }
}

export function isDbConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

export async function withTransaction<T>(
  fn: (session: ClientSession | null) => Promise<T>,
): Promise<T> {
  // If replica set is available, use real transaction
  if (isReplicaSet) {
    const session = await mongoose.startSession();
    try {
      let result!: T;
      await session.withTransaction(async () => {
        result = await fn(session);
      });
      return result;
    } finally {
      await session.endSession();
    }
  } else {
    // Non-replica set fallback
    return fn(null);
  }
}

import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import type { Application } from 'express';
import { createApp } from '../../src/app';
// Importing the model barrel registers every model with mongoose.
import '../../src/models';
import { seedQuotationTemplates } from '../../src/services/quotationTemplateService';
import { getSettings } from '../../src/services/settingsService';

let replSet: MongoMemoryReplSet | null = null;

// Tests always run against a dedicated database so they never touch the
// application's real data (which uses DB_NAME=kodeara_crm).
const TEST_DB_NAME = 'kodeara_test';

/**
 * Returns the configured remote connection string when MONGODB_URI points at a
 * real, externally hosted cluster (e.g. MongoDB Atlas). The localhost
 * placeholder used for the in-memory fallback returns null.
 */
function externalUri(): string | null {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) return null;
  if (uri.includes('127.0.0.1') || uri.includes('localhost')) return null;
  return uri;
}

/**
 * Connects mongoose to the test database. A remote cluster (MongoDB Atlas) is
 * used when MONGODB_URI points at one; otherwise a local in-memory replica set
 * is started so transactions are available. Indexes are synchronized and the
 * default quotation templates + settings are seeded, mirroring server startup.
 */
export async function startTestDatabase(): Promise<void> {
  const remote = externalUri();
  let uri: string;

  if (remote) {
    // MongoDB Atlas clusters are replica sets, so multi-document transactions
    // (used by quotation convert and payments) work out of the box.
    uri = remote;
  } else {
    replSet = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
    });
    uri = replSet.getUri();
  }

  await mongoose.connect(uri, { dbName: TEST_DB_NAME });

  // Start from a clean database so first-run assertions are deterministic.
  await mongoose.connection.dropDatabase();

  await Promise.all(mongoose.modelNames().map((name) => mongoose.model(name).syncIndexes()));
  await seedQuotationTemplates();
  await getSettings();
}

export async function stopTestDatabase(): Promise<void> {
  await mongoose.disconnect();
  if (replSet) {
    await replSet.stop();
    replSet = null;
  }
}

export async function clearDatabase(): Promise<void> {
  const collections = mongoose.connection.db?.collections() ?? [];
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

export function buildApp(): Application {
  return createApp();
}

import { createServer } from 'http';
import { createApp } from './app';
import { config } from './config';
import { connectDB, closeDB } from './db';
import { logger } from './utils/logger';
import { seedQuotationTemplates } from './services/quotationTemplateService';
import { getSettings } from './services/settingsService';
import { startBackgroundJobs } from './jobs/hourlyCron';
import mongoose from 'mongoose';

async function bootstrap() {
  logger.info({ env: config.env }, 'Initializing Kodeara CRM API service...');

  // 1. Connect to MongoDB with retry backoff
  await connectDB();

  // 2. Build indexes idempotently
  try {
    logger.info('Building MongoDB schema indexes...');
    await Promise.all(
      mongoose.modelNames().map(async (modelName) => {
        await mongoose.model(modelName).syncIndexes();
      }),
    );
    logger.info('Schema indexes synchronized successfully');
  } catch (err) {
    logger.warn({ err }, 'Warning during index synchronization');
  }

  // 3. Seed default quotation templates and settings if absent
  try {
    await seedQuotationTemplates();
    await getSettings();
    logger.info('Initial seed check completed');
  } catch (err) {
    logger.error({ err }, 'Error during initial data seeding');
  }

  // 4. Start scheduled background jobs
  const cronJob = startBackgroundJobs();

  // 5. Create HTTP Server and Listen
  const app = createApp();
  const server = createServer(app);

  server.listen(config.port, '0.0.0.0', () => {
    logger.info(
      `Kodeara CRM API is listening on http://0.0.0.0:${config.port} (env: ${config.env})`,
    );
  });

  // 6. Graceful shutdown handler
  let isShuttingDown = false;

  async function gracefulShutdown(signal: string) {
    if (isShuttingDown) return;
    isShuttingDown = true;
    logger.info({ signal }, 'Graceful shutdown initiated. Closing connections...');

    // Stop accepting new connections
    server.close(async () => {
      logger.info('HTTP server closed');

      // Stop cron job
      cronJob.stop();

      // Close DB connection
      try {
        await closeDB();
      } catch (err) {
        logger.error({ err }, 'Error closing MongoDB connection');
      }

      logger.info('Graceful shutdown complete');
      process.exit(0);
    });

    // Force exit after 10 seconds if graceful shutdown hangs
    setTimeout(() => {
      logger.fatal('Forceful termination: shutdown timed out after 10s');
      process.exit(1);
    }, 10000);
  }

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
  process.on('SIGINT', () => gracefulShutdown('SIGINT'));

  process.on('unhandledRejection', (reason) => {
    logger.fatal({ err: reason }, 'Unhandled Promise Rejection detected');
    process.exit(1);
  });

  process.on('uncaughtException', (err) => {
    logger.fatal({ err }, 'Uncaught Exception detected');
    process.exit(1);
  });
}

bootstrap().catch((err) => {
  logger.fatal({ err }, 'Fatal error during server startup');
  process.exit(1);
});

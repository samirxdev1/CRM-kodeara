import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  PORT: z
    .string()
    .default('3000')
    .transform((val) => {
      const parsed = parseInt(val, 10);
      if (isNaN(parsed) || parsed <= 0) {
        throw new Error('PORT must be a positive integer');
      }
      return parsed;
    }),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  DB_USERNAME: z.string().optional(),
  DB_PASSWORD: z.string().optional(),
  DB_NAME: z.string().default('kodeara_crm'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters long'),
  ALLOWED_ORIGINS: z.string().default('http://localhost:3000,http://localhost:5173'),
});

function loadConfig() {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const errorDetails = result.error.errors
      .map((err) => `${err.path.join('.')}: ${err.message}`)
      .join(', ');
    console.error(
      `Configuration error: Missing or invalid environment variable(s): ${errorDetails}`,
    );
    process.exit(1);
  }

  const raw = result.data;

  // Process MONGODB_URI with placeholders if username/password provided
  let mongoUri = raw.MONGODB_URI;
  if (mongoUri.includes('<username>') && raw.DB_USERNAME) {
    mongoUri = mongoUri.replace('<username>', encodeURIComponent(raw.DB_USERNAME));
  }
  if (mongoUri.includes('<password>') && raw.DB_PASSWORD) {
    mongoUri = mongoUri.replace('<password>', encodeURIComponent(raw.DB_PASSWORD));
  }

  // Parse allowed origins
  const origins = raw.ALLOWED_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (raw.NODE_ENV === 'production') {
    if (origins.includes('*')) {
      console.error(
        'Configuration error: Wildcard "*" is not permitted in ALLOWED_ORIGINS in production',
      );
      process.exit(1);
    }
    if (raw.JWT_SECRET.length < 32) {
      console.error('Configuration error: JWT_SECRET must be at least 32 characters in production');
      process.exit(1);
    }
  }

  return {
    port: raw.PORT,
    env: raw.NODE_ENV,
    logLevel: raw.LOG_LEVEL,
    mongoUri,
    dbName: raw.DB_NAME,
    jwtSecret: raw.JWT_SECRET,
    allowedOrigins: origins,
    isProd: raw.NODE_ENV === 'production',
    isTest: raw.NODE_ENV === 'test',
  };
}

export type Config = ReturnType<typeof loadConfig>;
export const config = loadConfig();

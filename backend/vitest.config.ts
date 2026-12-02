import { defineConfig } from 'vitest/config';
import { config as loadEnv } from 'dotenv';

// Load backend/.env so integration tests can reach the configured cluster
// (e.g. MongoDB Atlas) instead of downloading an in-memory MongoDB binary.
loadEnv();

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    testTimeout: 120000,
    hookTimeout: 180000,
    include: ['tests/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      PORT: '3999',
      // Tests reuse the real cluster when MONGODB_URI points at one; otherwise
      // they fall back to an in-memory replica set.
      MONGODB_URI: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/kodeara_test',
      // Always use an isolated database so tests never touch production data.
      DB_NAME: 'kodeara_test',
      JWT_SECRET: process.env.JWT_SECRET || 'test-only-jwt-secret-key-0123456789abcdef',
      ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS || 'http://localhost:5173',
    },
  },
});

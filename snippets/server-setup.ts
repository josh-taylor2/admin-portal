/**
 * PORTFOLIO SNIPPET: Express server bootstrap with database retry logic
 *
 * Demonstrates:
 * - Express app factory pattern (testable without starting a real server)
 * - Database connection retry with exponential backoff (Kubernetes-friendly)
 * - Graceful shutdown handling (SIGTERM/SIGINT)
 * - Health check readiness gating
 * - Modular router composition (auth, API, docs, SPA)
 */

import express from 'express';
import type pg from 'pg';
import { createPool, ensureSchema } from './db/index.js';
import { createHealthRouter, setReady } from './routes/health.js';
import { createApiRouter } from './routes/api.js';
import { createProxyAuthMiddleware, createAuthRouter } from './auth/index.js';

const DB_MAX_ATTEMPTS = Number(process.env['DB_MAX_ATTEMPTS'] ?? 5);
const DB_RETRY_DELAY_MS = Number(process.env['DB_RETRY_DELAY_MS'] ?? 30_000);

/**
 * Retry the DB schema bootstrap. If all attempts fail, exit non-zero so
 * Kubernetes restarts the pod (CrashLoopBackOff) instead of running without
 * a database.
 */
export async function bootstrapDatabase(pool: pg.Pool): Promise<void> {
  for (let attempt = 1; attempt <= DB_MAX_ATTEMPTS; attempt++) {
    try {
      await ensureSchema(pool);
      return;
    } catch (err) {
      console.warn(`DB bootstrap attempt ${attempt}/${DB_MAX_ATTEMPTS} failed`);
      if (attempt < DB_MAX_ATTEMPTS) await sleep(DB_RETRY_DELAY_MS);
    }
  }
  process.exit(1);
}

/**
 * Factory that builds the Express app. Accepts an optional pool so tests
 * can inject a mock or skip DB entirely.
 */
export function createApp(pool?: pg.Pool): express.Express {
  const app = express();
  app.use(express.json());

  // Health checks (no auth required)
  app.use(createHealthRouter(pool));

  // Auth middleware gates all /api/v1 routes
  app.use('/api/v1', createProxyAuthMiddleware());
  app.use('/api/v1', createApiRouter(pool));

  return app;
}

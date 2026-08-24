/**
 * PORTFOLIO SNIPPET: API router composition
 *
 * Demonstrates:
 * - Modular domain routing (exchanges, database, sftp)
 * - Optional dependency injection (pool may be undefined in test/degraded mode)
 * - Catch-all 404 for unmatched API paths
 */

import { Router, Request, Response } from 'express';
import type pg from 'pg';
import { createExchangesRouter } from '../exchanges/router.js';
import { createDatabaseRouter } from '../database/router.js';
import { createSftpRouter } from '../sftp/router.js';

export function createApiRouter(pool?: pg.Pool): Router {
  const router = Router();

  // Each domain owns its own sub-router with full CRUD
  if (pool) {
    router.use('/exchanges', createExchangesRouter(pool));
  }
  router.use('/database', createDatabaseRouter(pool));
  router.use('/sftp', createSftpRouter(pool));

  // Any /api/v1/* path that doesn't match a route
  router.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'not_found', message: 'The requested resource does not exist' });
  });

  return router;
}

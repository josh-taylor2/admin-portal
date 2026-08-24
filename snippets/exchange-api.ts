/**
 * PORTFOLIO SNIPPET: Bidirectional encrypted exchange API handlers
 *
 * Demonstrates:
 * - Role-based access control (admin vs customer, direction-aware)
 * - Encryption at rest (encrypt on write, decrypt on read)
 * - Pagination with offset/limit and total count
 * - Input validation with clear error responses
 * - Read receipts (mark-as-read on first recipient access)
 */

import type { Request, Response } from 'express';
import type pg from 'pg';
import { encrypt, decrypt, loadEncryptionKey } from '../crypto/encryption.js';
import { createExchange, getExchangeById, listExchanges, markExchangeRead } from './queries.js';

type ExchangeDirection = 'customer_to_admin' | 'admin_to_customer';

/** Each role can only send in one direction. */
const SEND_DIRECTION: Record<string, ExchangeDirection> = {
  admin: 'admin_to_customer',
  customer: 'customer_to_admin',
};

const RECEIVE_DIRECTION: Record<string, ExchangeDirection> = {
  admin: 'customer_to_admin',
  customer: 'admin_to_customer',
};

const MAX_MESSAGE_BYTES = 64 * 1024;

/**
 * POST /api/exchanges — Send an encrypted message.
 * Direction is derived from the caller's role (no spoofing).
 */
export function createExchangeHandler(pool: pg.Pool) {
  return async (req: Request, res: Response): Promise<void> => {
    const role = req.user!.role;
    const direction = SEND_DIRECTION[role];
    if (!direction) {
      res.status(403).json({ error: 'forbidden', message: 'Your role cannot send exchanges' });
      return;
    }

    const message = req.body?.message;
    if (typeof message !== 'string' || message.trim() === '') {
      res.status(400).json({ error: 'validation_error', message: 'A non-empty message is required' });
      return;
    }
    if (Buffer.byteLength(message, 'utf8') > MAX_MESSAGE_BYTES) {
      res.status(400).json({ error: 'validation_error', message: 'Message exceeds 64 KB limit' });
      return;
    }

    const ciphertext = encrypt(message, loadEncryptionKey());
    const created = await createExchange(pool, direction, ciphertext, role);

    res.status(201).json({
      id: created.id,
      direction,
      createdBy: role,
      createdAt: created.createdAt,
    });
  };
}

/**
 * GET /api/exchanges/:id — Decrypt and return a single message.
 * Records a read receipt if the reader is the recipient.
 */
export function getExchangeHandler(pool: pg.Pool) {
  return async (req: Request, res: Response): Promise<void> => {
    const row = await getExchangeById(pool, req.params.id);
    if (!row) {
      res.status(404).json({ error: 'not_found', message: 'Exchange not found' });
      return;
    }

    const role = req.user!.role;
    const isRecipient = RECEIVE_DIRECTION[role] === row.direction;
    const isSender = SEND_DIRECTION[role] === row.direction;
    if (!isRecipient && !isSender) {
      res.status(403).json({ error: 'forbidden', message: 'You cannot read this exchange' });
      return;
    }

    // First-time recipient read triggers a read receipt
    if (isRecipient && row.readAt === null) {
      await markExchangeRead(pool, row.id, role);
    }

    const plaintext = decrypt(row.message, loadEncryptionKey());
    res.status(200).json({ id: row.id, direction: row.direction, message: plaintext });
  };
}

/**
 * PORTFOLIO SNIPPET: Capability toggle service (enable/disable features)
 *
 * Demonstrates:
 * - Clean service layer pattern separating business logic from HTTP handling
 * - PostgreSQL parameterized queries (SQL injection safe)
 * - UPSERT pattern (INSERT ... ON CONFLICT DO UPDATE)
 * - Default-on semantics (missing row = enabled)
 */

import type pg from 'pg';

export class CapabilityService {
  constructor(private pool: pg.Pool) {}

  /**
   * Check if a capability is currently enabled.
   * No row in the table = enabled by default.
   */
  async isEnabled(capability: string): Promise<boolean> {
    const result = await this.pool.query(
      'SELECT enabled FROM capability_enablements WHERE capability = $1',
      [capability],
    );
    if (result.rows.length === 0) return true; // on by default
    return result.rows[0].enabled;
  }

  /**
   * Toggle a capability on or off. Uses UPSERT so the first toggle creates
   * the row and subsequent ones update it. Returns the previous state.
   */
  async setEnabled(capability: string, enabled: boolean): Promise<boolean> {
    const result = await this.pool.query(
      `INSERT INTO capability_enablements (capability, enabled)
       VALUES ($1, $2)
       ON CONFLICT (capability)
       DO UPDATE SET enabled = $2, updated_at = NOW()
       RETURNING (SELECT enabled FROM capability_enablements WHERE capability = $1) AS previous_enabled`,
      [capability, enabled],
    );
    return result.rows[0]?.previous_enabled ?? true;
  }
}

-- PORTFOLIO SNIPPET: Database schema (idempotent, runs on every pod startup)
--
-- Demonstrates:
-- - Idempotent DDL (IF NOT EXISTS everywhere — safe to re-run)
-- - Encrypted-at-rest message storage pattern
-- - Capability toggle table (simple on/off per feature)
-- - Audit trail that survives entity deletion
-- - Proper indexing for pagination queries

-- Encrypted exchanges between two roles (admin ↔ customer)
CREATE TABLE IF NOT EXISTS exchanges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  direction VARCHAR(32) NOT NULL,
  message TEXT NOT NULL,                    -- encrypted ciphertext at rest
  created_by VARCHAR(255) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  read_at TIMESTAMPTZ,
  read_by VARCHAR(255),
  CONSTRAINT exchanges_direction_check
    CHECK (direction IN ('customer_to_admin', 'admin_to_customer'))
);

-- Audit log — append-only, never deleted even when parent entities are removed
CREATE TABLE IF NOT EXISTS audit_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type VARCHAR(100) NOT NULL,
  entity_id UUID NOT NULL,
  action VARCHAR(100) NOT NULL,
  actor VARCHAR(255) NOT NULL,
  detail JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Feature toggles (at most 2 rows: 'sftp' and 'database')
-- Missing row = enabled (application code default)
CREATE TABLE IF NOT EXISTS capability_enablements (
  capability VARCHAR(50) PRIMARY KEY,
  enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for common query patterns
CREATE INDEX IF NOT EXISTS idx_exchanges_direction_created
  ON exchanges(direction, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_events_entity_id
  ON audit_events(entity_id);

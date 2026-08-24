# Admin Portal (Internship Project)

> ⚠️ This repo contains architecture documentation and sanitized code snippets from a proprietary internal tool. It is not a runnable application.

## Problem

CloudOps administrators had no self-service way to manage customer configurations. Every change required a developer to manually modify files — slow, error-prone, and unscalable.

## Solution

A full-stack web application with:
- Role-based access (admin vs. customer views)
- Encrypted bidirectional messaging between admin and customer
- Feature toggles to enable/disable customer capabilities (SFTP, Database)
- Full audit trail of all actions
- Kubernetes-native deployment with idempotent schema migrations

## Architecture

```
┌──────────────┐     ┌──────────────────┐     ┌────────────┐
│   Vue 3 UI   │────▶│  Express API     │────▶│ PostgreSQL │
│  (Vite/TS)   │     │  (TypeScript)    │     │            │
└──────────────┘     └──────────────────┘     └────────────┘
                            │
                     ┌──────┴──────┐
                     │  Keycloak   │
                     │ (OAuth2     │
                     │  Proxy)     │
                     └─────────────┘
```

**Frontend:** Vue 3 (Composition API), TypeScript, Vite  
**Backend:** Node.js, Express, TypeScript  
**Database:** PostgreSQL (idempotent schema migrations on pod startup)  
**Auth:** OAuth2 proxy (Keycloak) + role extraction middleware  
**Deployment:** Helm chart on Kubernetes (EKS)

## My Contribution

Designed and built this application from scratch:
- Database schema design (see `snippets/database-schema.sql`)
- REST API with encrypted exchange system (see `snippets/exchange-api.ts`)
- Capability toggle service with UPSERT pattern (see `snippets/capability-service.ts`)
- Vue 3 frontend components (see `snippets/capability-toggle.vue`)
- Server bootstrap with retry logic for Kubernetes restarts (see `snippets/server-setup.ts`)
- Modular API router (see `snippets/api-router.ts`)

## Key Technical Decisions

1. **Encryption at rest** — Exchange messages are encrypted before storage using AES-256-GCM, decrypted only on read by an authorized role.
2. **Default-on capabilities** — Missing row = enabled. Admins must explicitly disable, making the system safe-by-default.
3. **Idempotent schema** — `CREATE IF NOT EXISTS` everywhere so the pod can restart without manual migration steps.
4. **Fire-and-forget audit** — Audit writes don't block the response. The user gets confirmation immediately; audit is bookkeeping.

## Tech Stack

TypeScript · Express · Vue 3 · PostgreSQL · Helm · Kubernetes · Keycloak · Docker

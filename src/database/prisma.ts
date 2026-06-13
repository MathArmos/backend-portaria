import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

// Pool sizing seam (M4-R8). Exported pure function so the PG_POOL_MAX wiring is
// unit-testable without a real database connection.
//
// Cloud SQL allows ~100 connections/instance. With worker (min=1) + api (0→N),
// PG_POOL_MAX × max-instances must stay < 100. Default 10 is safe for Tier 1;
// recalibrate once --max-instances is fixed (M5).
export function buildPoolConfig() {
  // Cloud SQL (private IP) serves TLS with a Google-managed CA not in the system
  // trust store. The migration engine treats sslmode=require as "encrypt, don't
  // verify", but the node pg adapter verifies by default → TlsConnectionError.
  // On a private VPC we encrypt without CA verification. Scoped to the DB pool so
  // outbound TLS (Meta/Vertex) keeps full verification. Only enabled when the URL
  // requests SSL, so local dev (no sslmode) is unaffected.
  const url = process.env.DATABASE_URL ?? '';
  const needsSsl = /sslmode=(require|no-verify|verify-ca|verify-full)/.test(url);

  return {
    connectionString: url,
    max: Number(process.env.PG_POOL_MAX ?? 10),
    ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
  };
}

// PrismaPg accepts a pg.PoolConfig (which carries `max`) as its first argument,
// so the pool bound is passed directly without a separate pg.Pool.
const adapter = new PrismaPg(buildPoolConfig());

export const prisma = new PrismaClient({ adapter });

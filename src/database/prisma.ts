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
  return {
    connectionString: process.env.DATABASE_URL,
    max: Number(process.env.PG_POOL_MAX ?? 10),
  };
}

// PrismaPg accepts a pg.PoolConfig (which carries `max`) as its first argument,
// so the pool bound is passed directly without a separate pg.Pool.
const adapter = new PrismaPg(buildPoolConfig());

export const prisma = new PrismaClient({ adapter });

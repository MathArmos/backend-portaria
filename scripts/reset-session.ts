import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import Redis from 'ioredis';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });
const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379');

const DEFAULT_PHONE = '554490000001';

async function main() {
  const phone = process.argv[2] ?? process.env.TEST_PHONE ?? DEFAULT_PHONE;

  const openSessions = await prisma.session.findMany({
    where: { phone, status: { not: 'CLOSED' } },
    select: { id: true },
  });

  if (openSessions.length === 0) {
    console.log(`Nenhuma sessão aberta encontrada para ${phone}.`);
  } else {
    await prisma.session.updateMany({
      where: { phone, status: { not: 'CLOSED' } },
      data: { status: 'CLOSED', closedAt: new Date() },
    });

    console.log(`${openSessions.length} sessão(ões) fechada(s) para ${phone}.`);
  }

  const redisKeys = [`session:${phone}:last_message`];

  for (const s of openSessions) {
    redisKeys.push(
      `collection:control:${s.id}`,
      `collection:control:${s.id}:done`,
      `collection:tag:${s.id}`,
      `collection:tag:${s.id}:done`,
      `review:attempts:${s.id}`,
    );
  }

  const deleted = await redis.del(...redisKeys);
  console.log(`Redis: ${deleted} chave(s) removida(s).`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await redis.quit();
  });

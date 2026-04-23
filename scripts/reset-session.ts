import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

async function main() {
  const phone = process.argv[2];

  if (!phone) {
    console.error('Uso: npm run dev:reset-session -- <phone>');
    console.error('Exemplo: npm run dev:reset-session -- 554490000001');
    process.exit(1);
  }

  const result = await prisma.session.updateMany({
    where: {
      phone,
      status: { not: 'CLOSED' },
    },
    data: {
      status: 'CLOSED',
      closedAt: new Date(),
    },
  });

  if (result.count === 0) {
    console.log(`Nenhuma sessão aberta encontrada para o número ${phone}.`);
  } else {
    console.log(`${result.count} sessão(ões) fechada(s) para ${phone}.`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const INCLUDE = {
  attachments: true,
  resident: {
    select: {
      name: true,
      apartment: { select: { identifier: true } },
      condominium: { select: { name: true } },
    },
  },
} as const;

async function test() {
  const tenantId = '5c336b8a-ad06-428e-8f59-e8e4968084be';
  const results = await prisma.occurrence.findMany({
    where: { tenantId },
    include: INCLUDE,
    orderBy: { createdAt: 'desc' },
  });
  console.log('Results length:', results.length);
  if (results.length > 0) {
    console.log(JSON.stringify(results[0], null, 2));
  }
}

test()
  .catch(console.error)
  .finally(() => prisma.$disconnect());

import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import Redis from 'ioredis';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });
const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379');

const PHONE = process.argv[2] ?? '554490000001';

async function main() {
    console.log('Phone target:', PHONE);
    console.log('TENANT_ID env:', process.env.TENANT_ID);

    const sessions = await prisma.session.findMany({
        where: { phone: PHONE },
        orderBy: { startedAt: 'desc' },
        take: 10,
        select: { id: true, status: true, startedAt: true, closedAt: true, lastWamid: true, residentId: true },
    });

    console.log('\n--- Sessions for phone (last 10) ---');
    console.table(sessions);

    const open = sessions.filter((s) => s.status !== 'CLOSED');
    console.log(`\nOpen (non-CLOSED) sessions: ${open.length}`);

    console.log('\n--- Redis keys for this phone ---');
    const phoneKeys = await redis.keys(`*${PHONE}*`);
    console.log(phoneKeys);

    if (open.length > 0) {
        console.log('\n--- Redis keys for active session ids ---');
        for (const s of open) {
            const sessionKeys = await redis.keys(`*${s.id}*`);
            console.log(`Session ${s.id} (${s.status}):`, sessionKeys);
        }
    }

    console.log('\n--- Lock keys (any) ---');
    const lockKeys = await redis.keys('lock:*');
    console.log(lockKeys.slice(0, 20));

    console.log('\n--- Last 5 messages for open sessions ---');
    if (open.length > 0) {
        for (const s of open) {
            const msgs = await prisma.message.findMany({
                where: { sessionId: s.id },
                orderBy: { timestamp: 'desc' },
                take: 5,
                select: { role: true, content: true, timestamp: true, wamid: true },
            });
            console.log(`Session ${s.id}:`);
            msgs.forEach((m) => console.log(`  [${m.role}] ${m.content.slice(0, 80)}`));
        }
    }
}

main()
    .catch((e) => console.error(e))
    .finally(async () => {
        await prisma.$disconnect();
        await redis.quit();
    });

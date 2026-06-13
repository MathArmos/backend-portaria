import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
    const condos = await prisma.condominium.findMany({
        include: { rules: true, residents: { select: { name: true, phone: true, unit: true } } },
        orderBy: { name: 'asc' },
    });

    for (const c of condos) {
        console.log(`\n=== ${c.name} (${c.id}) ===`);
        console.log(`Active: ${c.active} | Residents: ${c.residents.length}`);
        if (c.residents.length > 0) {
            console.table(c.residents);
        }
        if (!c.rules) {
            console.log('No rules configured.');
            continue;
        }
        console.log('--- faqContent ---');
        console.log(c.rules.faqContent ?? '(null)');
        console.log('--- customProcedures ---');
        console.log(c.rules.customProcedures ?? '(null)');
        console.log('--- booleans/limits ---');
        console.log({
            requiresVisitorDocument: c.rules.requiresVisitorDocument,
            requiresProviderDocument: c.rules.requiresProviderDocument,
            allowsRemoteAuthorization: c.rules.allowsRemoteAuthorization,
            maxSimultaneousVisitors: c.rules.maxSimultaneousVisitors,
            serviceProviderHours: c.rules.serviceProviderHours,
            realEstateAgentHours: c.rules.realEstateAgentHours,
        });
    }
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => prisma.$disconnect());

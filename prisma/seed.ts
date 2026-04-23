import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
    console.log('🌱 Seeding...');

    // -------------------------------------------------------
    // TENANT — Portaria Exemplo
    // -------------------------------------------------------
    const tenant = await prisma.tenant.upsert({
        where: { slug: 'portaria-exemplo' },
        update: {},
        create: {
            document: '12.345.678/0001-99',
            name: 'Portaria Exemplo',
            email: 'admin@portaria.example',
            slug: 'portaria-exemplo',
            active: true,
        },
    });

    console.log(`✅ Tenant: ${tenant.name} (${tenant.id})`);

    // -------------------------------------------------------
    // OPERATOR
    // -------------------------------------------------------
    const passwordHash = await bcrypt.hash('Operador@123', 10);

    const operator = await prisma.operator.upsert({
        where: { tenantId_phone: { tenantId: tenant.id, phone: '5511999990001' } },
        update: { email: 'carlos@portaria.example', passwordHash },
        create: {
            tenantId: tenant.id,
            name: 'Carlos Operador',
            email: 'carlos@portaria.example',
            passwordHash,
            phone: '5511999990001',
            active: true,
        },
    });

    console.log(`✅ Operator: ${operator.name}`);

    // -------------------------------------------------------
    // CONDOMINIUM 1 — Residencial das Flores
    // -------------------------------------------------------
    const condFlores = await prisma.condominium.upsert({
        where: { id: 'cond-flores-001' },
        update: {},
        create: {
            id: 'cond-flores-001',
            tenantId: tenant.id,
            name: 'Residencial das Flores',
            address: 'Rua das Flores, 100 — São Paulo/SP',
            situatorAccountId: null,
            active: true,
        },
    });

    await prisma.condominiumRules.upsert({
        where: { condominiumId: condFlores.id },
        update: {},
        create: {
            tenantId: tenant.id,
            condominiumId: condFlores.id,
            requiresVisitorDocument: false,
            requiresProviderDocument: true,
            allowsRemoteAuthorization: true,
            maxSimultaneousVisitors: 3,
            customProcedures: 'Portaria funciona 24h. Prestadores devem aguardar na guarita.',
            faqContent: [
                'P: Posso liberar visitante pelo WhatsApp?',
                'R: Sim, é só me informar o nome e horário de chegada.',
                '',
                'P: Preciso de documento para visita?',
                'R: Não é obrigatório para visitas normais, mas é necessário para prestadores.',
                '',
                'P: Como cancelo uma visita já agendada?',
                'R: Me informe o nome do visitante e o horário para cancelar.',
            ].join('\n'),
        },
    });

    console.log(`✅ Condomínio: ${condFlores.name}`);

    // -------------------------------------------------------
    // CONDOMINIUM 2 — Edifício Central
    // -------------------------------------------------------
    const condCentral = await prisma.condominium.upsert({
        where: { id: 'cond-central-001' },
        update: {},
        create: {
            id: 'cond-central-001',
            tenantId: tenant.id,
            name: 'Edifício Central',
            address: 'Av. Paulista, 1000 — São Paulo/SP',
            situatorAccountId: null,
            active: true,
        },
    });

    await prisma.condominiumRules.upsert({
        where: { condominiumId: condCentral.id },
        update: {},
        create: {
            tenantId: tenant.id,
            condominiumId: condCentral.id,
            requiresVisitorDocument: true,
            requiresProviderDocument: true,
            allowsRemoteAuthorization: false,
            maxSimultaneousVisitors: null,
            customProcedures: 'Autorização presencial obrigatória para todos os acessos.',
            faqContent: null,
        },
    });

    console.log(`✅ Condomínio: ${condCentral.name}`);

    // -------------------------------------------------------
    // RESIDENTS — substituir phones pelos números reais de teste
    // -------------------------------------------------------
    const residentsData = [
        {
            tenantId: tenant.id,
            condominiumId: condFlores.id,
            name: 'Matheus Ramos',
            unit: '101',
            phone: '5544990000001',
        },
        {
            tenantId: tenant.id,
            condominiumId: condFlores.id,
            name: 'Ana Souza',
            unit: '202',
            phone: '5511999990002',
        },
        {
            tenantId: tenant.id,
            condominiumId: condCentral.id,
            name: 'Roberto Lima',
            unit: '305',
            phone: '5511999990003',
        },
    ];

    const createdResidents: Record<string, string> = {}; // name → id

    for (const data of residentsData) {
        const r = await prisma.resident.upsert({
            where: { tenantId_phone: { tenantId: data.tenantId, phone: data.phone } },
            update: {},
            create: data,
        });

        createdResidents[r.name] = r.id;
        console.log(`✅ Morador: ${r.name} — unidade ${r.unit} (${r.phone})`);
    }

    // -------------------------------------------------------
    // FREQUENT VISITORS
    // -------------------------------------------------------
    const matheusId = createdResidents['Matheus Ramos'];

    const frequentVisitorsData = [
        {
            id: `fv-${matheusId}-mae`,
            tenantId: tenant.id,
            residentId: matheusId,
            name: 'Maria Ramos',
            alias: 'mãe',
            phone: '5511988880001',
            document: null,
        },
        {
            id: `fv-${matheusId}-diarista`,
            tenantId: tenant.id,
            residentId: matheusId,
            name: 'Claudinha Diarista',
            alias: 'diarista',
            phone: '5511988880002',
            document: '123.456.789-00',
        },
    ];

    for (const fv of frequentVisitorsData) {
        await prisma.frequentVisitor.upsert({
            where: { id: fv.id },
            update: {},
            create: fv,
        });

        console.log(`✅ Visitante fixo: ${fv.name} (alias: ${fv.alias})`);
    }

    console.log('\n🎉 Seed concluído!');
    console.log(`\nTENANT_ID=${tenant.id}`);
    console.log('👆 Copie esse valor para o seu .env\n');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(() => prisma.$disconnect());

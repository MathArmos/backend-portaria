import 'dotenv/config';
import bcrypt from 'bcrypt';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, OperatorRole } from '@prisma/client';

function requireEnv(k: string): string {
    const v = process.env[k];
    if (!v) throw new Error(`Seed prod requires env ${k}`);
    return v;
}

function createPrismaClient(): PrismaClient {
    // Cloud SQL (private IP) serves TLS with a Google-managed CA not in the system
    // trust store. On a private VPC we encrypt without CA verification. Mirrors
    // src/database/prisma.ts buildPoolConfig(). Only when the URL requests SSL, so
    // local dev (no sslmode) is unaffected.
    const url = process.env.DATABASE_URL ?? '';
    const needsSsl = /sslmode=(require|no-verify|verify-ca|verify-full)/.test(url);
    const adapter = new PrismaPg({
        connectionString: url,
        ...(needsSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    });
    return new PrismaClient({ adapter });
}

export async function seedRealCondominiums(prisma: PrismaClient, tenantId: string): Promise<void> {
    const condExemplo = await prisma.condominium.upsert({
        where: { id: 'cond-exemplo-001' },
        update: {},
        create: {
            id: 'cond-exemplo-001',
            tenantId,
            name: 'Residencial Exemplo',
            address: 'Rua das Acácias, 100 — Centro',
            situatorAccountId: null,
            active: true,
        },
    });

    const exemploCustomProcedures = [
        'Condomínio Residencial Exemplo — Rua das Acácias, 100 — Centro',
        '80 apartamentos | Portaria 24h/7d',
        '',
        'CADASTRO DE VISITANTES (papel do agent)',
        '- O agent NÃO libera entrada nem abre portão. Apenas cadastra o visitante antecipadamente no sistema.',
        '- Quando o visitante chegar à portaria, o sistema reconhece o cadastro, a portaria libera fisicamente e o morador é notificado automaticamente.',
        '- Se NÃO houver cadastro prévio e o visitante já estiver chegando: o agent cadastra na hora pelo nome completo. A portaria recebe o cadastro em tempo real e libera a entrada.',
        '- Sem cadastro e sem resposta do morador em 2 minutos: a portaria nega o acesso e orienta o visitante a contatar o morador diretamente.',
        '',
        'CADASTRO DE PRESTADORES DE SERVIÇO (DENTRO do apartamento — eletricista, encanador, internet, manutenção doméstica, ar-condicionado, marido de aluguel, etc.)',
        '- Zeladora NÃO acompanha. Morador recebe diretamente no apartamento.',
        '- Horário padrão de atendimento na portaria: 08:00 às 11:30 e 13:00 às 16:30 (tolerância de 30 minutos).',
        '- O agent cadastra o prestador antecipadamente. Quando o prestador chegar dentro do horário, a portaria libera fisicamente.',
        '- Se o prestador chegar sem cadastro prévio: o agent cadastra na hora; a portaria libera após confirmação do sistema.',
        '',
        'PRESTADORES FORA DO HORÁRIO PADRÃO',
        '- Cadastro fora do horário NÃO garante liberação na chegada, exceto:',
        '  a) Autorização do síndico Ricardo — (44) 90000-0001: morador contata síndico, síndico autoriza e comunica à portaria.',
        '  b) Serviços emergenciais: chaveiro, encanador, internet, chuveiro, mecânico, elétrica essencial.',
        '     Nesses casos: a portaria libera fora do horário, desde que o morador informe o síndico formalizando a vinda do prestador.',
        '',
        'SERVIÇOS EM ÁREAS COMUNS (salão, churrasqueira, garagem, hall, corredores)',
        '- ATENÇÃO: aplica-se APENAS a áreas comuns. Serviços DENTRO do apartamento seguem o procedimento de ACESSO DE PRESTADORES DE SERVIÇO — sem acompanhamento da zeladora.',
        '- Prestadores em áreas comuns (buffet, decorador, DJ instalando equipamento, manutenção, limpeza pós-evento) NÃO podem ser recebidos pelo morador.',
        '- Acompanhamento OBRIGATÓRIO da zeladora Marta — (44) 90000-0002. O agent cadastra o prestador; a presença da zeladora é organizada pela portaria.',
        '- Disponibilidade: 08:00–11:30 e 13:00–16:30. Fora desse horário, prestador NÃO acessa área comum.',
        '- Manutenção/reforma das próprias áreas comuns (pintura, reparo de equipamentos) é responsabilidade do condomínio/administradora — morador não contrata.',
        '',
        'ENCOMENDAS',
        '- Prioridade: armário inteligente. Notificar morador via WhatsApp com número da porta.',
        '- Em casos que exijam código de retirada: morador deve informar à portaria com antecedência via WhatsApp.',
        '- Se armário indisponível: notificar morador para retirada ou autorização de pessoa de confiança.',
        '- ATENÇÃO: zeladora Marta NÃO recebe encomendas.',
        '- Correspondências: recebidas pelo zelador e depositadas no escaninho do morador.',
        '',
        'TECNOLOGIA DE ACESSO',
        '- Facial: cadastro liberado para novos moradores e visitantes autorizados. Seguir procedimento do condomínio.',
        '- Controle Nice: valor R$ 60,00, cobrado via boleto do condomínio.',
        '',
        'RESERVAS DE ÁREAS COMUNS',
        '- Áreas comuns no térreo. Reservas feitas com a administradora Exemplo — (44) 3000-0003 (WhatsApp disponível).',
        '- Com reserva confirmada: morador encaminha lista de convidados (nomes completos) pelo app ou WhatsApp com horário e local. O agent cadastra todos antecipadamente.',
        '',
        'REGISTRO DE OCORRÊNCIAS',
        '- Registrar: data, hora, unidade reclamante e descrição.',
        '- Orientar morador a comunicar também o síndico Ricardo.',
        '- Relatório consolidado encaminhado ao síndico ao final do dia.',
        '',
        'EMERGÊNCIAS',
        '- Orientar imediatamente: Bombeiros 193 | SAMU 192 | Polícia Militar 190.',
        '- Notificar síndico Ricardo imediatamente: (44) 90000-0001.',
        '- Acionar zeladora Marta se disponível no horário.',
        '',
        'CADASTRO DE NOVOS MORADORES',
        '- Dados necessários via WhatsApp: nome completo, CPF ou RG, telefone, data de nascimento.',
        '- Cadastro facial liberado. Verificar necessidade de autorização do síndico em casos específicos.',
        '- Controle Nice: R$ 60,00 via boleto do condomínio.',
        '',
        'CONTATOS DE REFERÊNCIA',
        '- Síndico Ricardo: (44) 90000-0001 (contato pode ser repassado aos moradores)',
        '- Administradora Exemplo: (44) 3000-0003 (WhatsApp disponível)',
        '- Zeladora Marta: (44) 90000-0002',
        '- Elevadores (manutenção): (44) 3000-0004 | 0800 000 0000',
    ].join('\n');

    await prisma.condominiumRules.upsert({
        where: { condominiumId: condExemplo.id },
        update: { customProcedures: exemploCustomProcedures },
        create: {
            tenantId,
            condominiumId: condExemplo.id,
            requiresVisitorDocument: false,
            requiresProviderDocument: true,
            allowsRemoteAuthorization: true,
            maxSimultaneousVisitors: null,
            serviceProviderHours: { start: '08:00', end: '16:30' },
            faqContent: null,
            customProcedures: exemploCustomProcedures,
        },
    });

    console.log(`✅ Condomínio: ${condExemplo.name}`);
}

/**
 * Operadores QUALITY do CLIENTE (Portaria Exemplo) — staff que opera o
 * painel web. Distinto dos sócios (ver scripts/create-partner-operators.ts).
 * Roda sempre (prod e dev); cada operador é pulado se a senha (env) não existir,
 * então o seed prod normal não quebra quando as envs não estão presentes.
 * Idempotente: upsert por (tenantId, phone). Login no painel é por email.
 */
interface ClientOperatorSeed {
    name: string;
    title: string; // descritivo (logs); a role é sempre QUALITY
    email: string;
    phone: string;
    passwordEnv: string;
}

const CLIENT_OPERATORS: ClientOperatorSeed[] = [
    { name: 'Bruno', title: 'Diretor', email: 'diretor@portaria.example', phone: '5511900000201', passwordEnv: 'CLIENT_ALAN_PASSWORD' },
    { name: 'Diego', title: 'Técnico', email: 'tecnico@portaria.example', phone: '5511900000202', passwordEnv: 'CLIENT_MARCO_PASSWORD' },
];

export async function seedClientOperators(prisma: PrismaClient, tenantId: string): Promise<void> {
    const rounds = Number(process.env.BCRYPT_ROUNDS ?? 12);

    for (const op of CLIENT_OPERATORS) {
        const pwd = process.env[op.passwordEnv];
        if (!pwd) {
            console.log(`⏭️  Operador cliente ${op.name} (${op.title}) pulado — env ${op.passwordEnv} ausente`);
            continue;
        }

        const passwordHash = await bcrypt.hash(pwd, rounds);
        const created = await prisma.operator.upsert({
            where: { tenantId_phone: { tenantId, phone: op.phone } },
            update: { name: op.name, email: op.email, passwordHash, role: OperatorRole.QUALITY, active: true },
            create: { tenantId, name: op.name, email: op.email, passwordHash, phone: op.phone, role: OperatorRole.QUALITY, active: true },
        });

        console.log(`✅ ${created.role} (cliente/${op.title}): ${created.name} — ${created.email}`);
    }
}

/**
 * Operadores QUALITY dos SÓCIOS da Portaria Exemplo (para conhecerem o sistema).
 * Mesmo padrão do seedClientOperators: roda sempre, pula se a senha-env ausente,
 * idempotente por (tenantId, phone). Login no painel por email.
 */
interface PartnerOperatorSeed {
    name: string;
    email: string;
    phone: string;
    passwordEnv: string;
}

const PARTNER_OPERATORS: PartnerOperatorSeed[] = [
    { name: 'Paula Andrade', email: 'socia.a@portaria.example', phone: '5511900000101', passwordEnv: 'PARTNER_PRISCILA_PASSWORD' },
    { name: 'João Moreira', email: 'socio.b@portaria.example', phone: '5511900000102', passwordEnv: 'PARTNER_JOSE_PASSWORD' },
    { name: 'Lucas Ferreira', email: 'socio.c@portaria.example', phone: '5511900000103', passwordEnv: 'PARTNER_LUCAS_PASSWORD' },
];

export async function seedPartnerOperators(prisma: PrismaClient, tenantId: string): Promise<void> {
    const rounds = Number(process.env.BCRYPT_ROUNDS ?? 12);

    for (const op of PARTNER_OPERATORS) {
        const pwd = process.env[op.passwordEnv];
        if (!pwd) {
            console.log(`⏭️  Sócio ${op.name} pulado — env ${op.passwordEnv} ausente`);
            continue;
        }

        const passwordHash = await bcrypt.hash(pwd, rounds);
        const created = await prisma.operator.upsert({
            where: { tenantId_phone: { tenantId, phone: op.phone } },
            update: { name: op.name, email: op.email, passwordHash, role: OperatorRole.QUALITY, active: true },
            create: { tenantId, name: op.name, email: op.email, passwordHash, phone: op.phone, role: OperatorRole.QUALITY, active: true },
        });

        console.log(`✅ ${created.role} (sócio): ${created.name} — ${created.email}`);
    }
}

export async function seedDevFixtures(prisma: PrismaClient, tenantId: string): Promise<void> {
    // -------------------------------------------------------
    // QUALITY OPERATOR (dev fixture — hardcoded password)
    // -------------------------------------------------------
    const qualityHash = await bcrypt.hash('Quality@123', Number(process.env.BCRYPT_ROUNDS ?? 10));

    const qualityOperator = await prisma.operator.upsert({
        where: { tenantId_phone: { tenantId, phone: '5511999990002' } },
        update: { email: 'ana.quality@portaria.example', passwordHash: qualityHash },
        create: {
            tenantId,
            name: 'Ana Quality',
            email: 'ana.quality@portaria.example',
            passwordHash: qualityHash,
            phone: '5511999990002',
            role: OperatorRole.QUALITY,
            active: true,
        },
    });

    console.log(`✅ Quality Operator: ${qualityOperator.name}`);

    // -------------------------------------------------------
    // CONDOMINIUM 1 — Residencial das Flores
    // -------------------------------------------------------
    const condFlores = await prisma.condominium.upsert({
        where: { id: 'cond-flores-001' },
        update: {},
        create: {
            id: 'cond-flores-001',
            tenantId,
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
            tenantId,
            condominiumId: condFlores.id,
            requiresVisitorDocument: false,
            requiresProviderDocument: true,
            allowsRemoteAuthorization: true,
            maxSimultaneousVisitors: 3,
            customProcedures: 'Portaria funciona 24h. Prestadores devem aguardar na guarita.',
            serviceProviderHours: { start: '07:00', end: '20:00' },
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
            tenantId,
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
            tenantId,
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
    // APARTMENTS
    // -------------------------------------------------------
    const aptExemplo101 = await prisma.apartment.upsert({
        where: { id: 'apt-exemplo-101' },
        update: {},
        create: {
            id: 'apt-exemplo-101',
            tenantId,
            condominiumId: 'cond-exemplo-001',
            identifier: '101',
            block: null,
            floor: 1,
            type: 'APARTMENT',
            active: true,
        },
    });
    console.log(`✅ Apartment: Residencial Exemplo — ${aptExemplo101.identifier}`);

    const aptFlores202 = await prisma.apartment.upsert({
        where: { id: 'apt-flores-202' },
        update: {},
        create: {
            id: 'apt-flores-202',
            tenantId,
            condominiumId: condFlores.id,
            identifier: '202',
            block: null,
            floor: 2,
            type: 'APARTMENT',
            active: true,
        },
    });
    console.log(`✅ Apartment: ${condFlores.name} — ${aptFlores202.identifier}`);

    const aptFlores305 = await prisma.apartment.upsert({
        where: { id: 'apt-flores-305' },
        update: {},
        create: {
            id: 'apt-flores-305',
            tenantId,
            condominiumId: condFlores.id,
            identifier: '305',
            block: 'B',
            floor: 3,
            type: 'APARTMENT',
            active: true,
        },
    });
    console.log(`✅ Apartment: ${condFlores.name} — ${aptFlores305.identifier} Bloco B`);

    const aptCentral305 = await prisma.apartment.upsert({
        where: { id: 'apt-central-305' },
        update: {},
        create: {
            id: 'apt-central-305',
            tenantId,
            condominiumId: condCentral.id,
            identifier: '305',
            block: null,
            floor: 3,
            type: 'APARTMENT',
            active: true,
        },
    });
    console.log(`✅ Apartment: ${condCentral.name} — ${aptCentral305.identifier}`);

    // -------------------------------------------------------
    // RESIDENTS — substituir phones pelos números reais de teste
    // -------------------------------------------------------
    const residentsData = [
        {
            tenantId,
            condominiumId: 'cond-exemplo-001',
            name: 'Matheus Ramos',
            apartmentId: aptExemplo101.id,
            phone: '554490000001',
        },
        {
            tenantId,
            condominiumId: condFlores.id,
            name: 'Ana Souza',
            apartmentId: aptFlores202.id,
            phone: '5511999990002',
        },
        {
            tenantId,
            condominiumId: condCentral.id,
            name: 'Roberto Lima',
            apartmentId: aptCentral305.id,
            phone: '5511999990003',
        },
        {
            tenantId,
            condominiumId: condFlores.id,
            name: 'Carlos Mendes',
            apartmentId: aptFlores305.id,
            phone: '5511988887777',
        },
    ];

    const createdResidents: Record<string, string> = {};

    for (const data of residentsData) {
        const r = await prisma.resident.upsert({
            where: { tenantId_phone: { tenantId: data.tenantId, phone: data.phone } },
            update: {},
            create: data,
        });

        createdResidents[r.name] = r.id;
        console.log(`✅ Morador: ${r.name} — apartmentId ${r.apartmentId} (${r.phone})`);
    }

    // -------------------------------------------------------
    // FREQUENT VISITORS
    // -------------------------------------------------------
    const matheusId = createdResidents['Matheus Ramos'];

    const frequentVisitorsData = [
        {
            id: `fv-${matheusId}-mae`,
            tenantId,
            residentId: matheusId,
            name: 'Maria Ramos',
            alias: 'mãe',
            phone: '5511988880001',
            document: null,
        },
        {
            id: `fv-${matheusId}-diarista`,
            tenantId,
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

    // -------------------------------------------------------
    // DEVICES (Controles e Tags)
    // -------------------------------------------------------
    const devicesData = [
        {
            id: 'dev-001',
            tenantId,
            condominiumId: 'cond-exemplo-001',
            apartmentId: aptExemplo101.id,
            residentId: matheusId,
            serial: 'TAG-1001',
            type: 'TAG',
            status: 'ACTIVE',
            deliverySLADays: 5,
            requestedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
            estimatedDeliveryAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
            beneficiaryName: 'Matheus Ramos',
        },
        {
            id: 'dev-002',
            tenantId,
            condominiumId: 'cond-exemplo-001',
            apartmentId: aptExemplo101.id,
            residentId: matheusId,
            serial: 'CTRL-2001',
            type: 'GATE_CONTROL',
            status: 'ACTIVE',
            deliverySLADays: 3,
            requestedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
            estimatedDeliveryAt: new Date(Date.now() - 27 * 24 * 60 * 60 * 1000),
            beneficiaryName: 'Matheus Ramos',
            vehiclePlate: 'ABC-1234',
            vehicleBrand: 'Honda',
            vehicleModel: 'Civic',
            vehicleColor: 'Prata',
        },
        {
            id: 'dev-003',
            tenantId,
            condominiumId: condFlores.id,
            apartmentId: aptFlores202.id,
            residentId: createdResidents['Ana Souza'],
            serial: 'TAG-V-3001',
            type: 'TAG_VEHICLE',
            status: 'REQUESTED',
            deliverySLADays: 7,
            requestedAt: new Date(),
            estimatedDeliveryAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            vehiclePlate: 'XYZ-9876',
            vehicleBrand: 'Toyota',
            vehicleModel: 'Corolla',
        },
        {
            id: 'dev-004',
            tenantId,
            condominiumId: condFlores.id,
            apartmentId: aptFlores305.id,
            residentId: createdResidents['Carlos Mendes'],
            serial: 'TAG-1002',
            type: 'TAG',
            status: 'SEPARATING',
            deliverySLADays: 5,
            requestedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
            estimatedDeliveryAt: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
            beneficiaryName: 'Carlos Mendes',
        },
        {
            id: 'dev-005',
            tenantId,
            condominiumId: condCentral.id,
            apartmentId: aptCentral305.id,
            residentId: createdResidents['Roberto Lima'],
            serial: 'CTRL-2002',
            type: 'GATE_CONTROL',
            status: 'DELIVERED',
            deliverySLADays: 5,
            requestedAt: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
            estimatedDeliveryAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
            beneficiaryName: 'Roberto Lima',
            vehiclePlate: 'DEF-5678',
        },
    ];

    for (const dev of devicesData) {
        await prisma.device.upsert({
            where: { id: dev.id },
            update: {},
            create: dev as any,
        });
        console.log(`✅ Dispositivo: ${dev.serial} (${dev.type})`);
    }

    // -------------------------------------------------------
    // OCCURRENCES (Ocorrências)
    // -------------------------------------------------------
    const occurrencesData = [
        {
            id: 'occ-001',
            tenantId,
            condominiumId: 'cond-exemplo-001',
            residentId: matheusId,
            type: 'RECLAMACAO_BARULHO',
            reason: 'Barulho excessivo no apartamento de cima após as 22h',
            status: 'OPEN',
            createdBy: 'AGENT',
            metadata: { priority: 'high' },
        },
        {
            id: 'occ-002',
            tenantId,
            condominiumId: 'cond-exemplo-001',
            residentId: matheusId,
            type: 'SOLICITACAO_CONTROLE',
            reason: 'Morador solicitou um novo controle de garagem',
            status: 'RESOLVED',
            createdBy: 'AGENT',
            resolvedAt: new Date(),
        },
        {
            id: 'occ-003',
            tenantId,
            condominiumId: condFlores.id,
            residentId: createdResidents['Ana Souza'],
            type: 'PROBLEMA_TAG_VEICULAR',
            reason: 'Tag veicular não está abrindo o portão',
            status: 'IN_PROGRESS',
            createdBy: 'OPERATOR',
        },
        {
            id: 'occ-004',
            tenantId,
            condominiumId: condFlores.id,
            residentId: createdResidents['Carlos Mendes'],
            type: 'CHAMADO_TECNICO',
            reason: 'Interfone do apartamento está com ruído',
            status: 'OPEN',
            createdBy: 'QUALITY',
        },
        {
            id: 'occ-005',
            tenantId,
            condominiumId: condCentral.id,
            residentId: createdResidents['Roberto Lima'],
            type: 'ADMINISTRATIVO_INTERNO',
            reason: 'Atualização de dados cadastrais',
            status: 'RESOLVED',
            createdBy: 'AGENT',
            resolvedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        },
    ];

    for (const occ of occurrencesData) {
        await prisma.occurrence.upsert({
            where: { id: occ.id },
            update: {},
            create: occ as any,
        });
        console.log(`✅ Ocorrência: ${occ.type} - ${occ.status}`);
    }
}

export async function main(prismaOverride?: PrismaClient): Promise<void> {
    const isProd = process.env.SEED_ENV === 'prod';
    console.log(`🌱 Seeding (${isProd ? 'PROD — enxuto' : 'DEV — fixtures'})...`);

    const prisma = prismaOverride ?? createPrismaClient();

    try {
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
        // OPERATOR — password from env in prod, hardcoded in dev
        // -------------------------------------------------------
        const operatorPassword = isProd
            ? requireEnv('SEED_OPERATOR_PASSWORD')
            : 'Operador@123';
        const passwordHash = await bcrypt.hash(operatorPassword, Number(process.env.BCRYPT_ROUNDS ?? 10));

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
        // REAL CONDOMINIUMS — always seeded (essential for operation)
        // -------------------------------------------------------
        await seedRealCondominiums(prisma, tenant.id);

        // -------------------------------------------------------
        // CLIENT QUALITY OPERATORS — always (skips per-operator if env absent)
        // -------------------------------------------------------
        await seedClientOperators(prisma, tenant.id);
        await seedPartnerOperators(prisma, tenant.id);

        // -------------------------------------------------------
        // DEV FIXTURES — only in non-prod environments
        // -------------------------------------------------------
        if (!isProd) {
            await seedDevFixtures(prisma, tenant.id);
        }

        console.log('\n🎉 Seed concluído!');
        console.log(`\nTENANT_ID=${tenant.id}`);
        console.log('👆 Copie esse valor para o seu .env\n');
    } finally {
        if (!prismaOverride) {
            await prisma.$disconnect();
        }
    }
}

if (require.main === module) {
    main().catch((e) => {
        console.error(e);
        process.exit(1);
    });
}

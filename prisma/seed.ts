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
    // CONDOMINIUM 3 — Residencial Exemplo
    // -------------------------------------------------------
    const condExemplo = await prisma.condominium.upsert({
        where: { id: 'cond-exemplo-001' },
        update: {},
        create: {
            id: 'cond-exemplo-001',
            tenantId: tenant.id,
            name: 'Residencial Exemplo',
            address: 'Rua das Acácias, 100 — Centro',
            situatorAccountId: null,
            active: true,
        },
    });

    await prisma.condominiumRules.upsert({
        where: { condominiumId: condExemplo.id },
        update: {},
        create: {
            tenantId: tenant.id,
            condominiumId: condExemplo.id,
            requiresVisitorDocument: false,
            requiresProviderDocument: true,
            allowsRemoteAuthorization: true,
            maxSimultaneousVisitors: null,
            serviceProviderHours: { start: '08:00', end: '16:30' },
            faqContent: null,
            customProcedures: [
                'Condomínio Residencial Exemplo — Rua das Acácias, 100 — Centro',
                '80 apartamentos | Portaria 24h/7d',
                '',
                'ACESSO DE VISITANTES',
                '- Se houver autorização prévia cadastrada: liberar portão e registrar acesso.',
                '- Se NÃO houver autorização prévia: notificar morador via WhatsApp com nome do visitante e solicitar confirmação (SIM/NÃO).',
                '- Se morador responder SIM: liberar portão e registrar acesso com horário.',
                '- Se morador responder NÃO ou sem resposta em 2 minutos: negar acesso e orientar visitante a contatar o morador diretamente.',
                '- O morador pode cadastrar visitantes com antecedência pelo app ou enviando nome completo e período de liberação via WhatsApp.',
                '',
                'ACESSO DE PRESTADORES DE SERVIÇO (DENTRO do apartamento — eletricista, encanador, internet, manutenção doméstica, ar-condicionado, marido de aluguel, etc.)',
                '- Zeladora NÃO acompanha. Morador recebe diretamente no apartamento.',
                '- Horário padrão: 08:00 às 11:30 e 13:00 às 16:30 (tolerância de 30 minutos).',
                '- Verificar autorizações cadastradas pelo morador. Se autorizado: liberar com registro de horário de entrada e saída.',
                '- Se NÃO autorizado: notificar morador via WhatsApp para confirmar em tempo real. Sem confirmação: negar acesso.',
                '',
                'PRESTADORES FORA DO HORÁRIO PADRÃO',
                '- Acesso NÃO é permitido fora do horário, exceto:',
                '  a) Autorização do síndico Ricardo — (44) 90000-0001: morador contata síndico, síndico autoriza e comunica à portaria.',
                '  b) Serviços emergenciais: chaveiro, encanador, internet, chuveiro, mecânico, elétrica essencial.',
                '     Nesses casos: permitido fora do horário, desde que o morador informe o síndico formalizando a vinda do prestador.',
                '',
                'SERVIÇOS EM ÁREAS COMUNS (salão, churrasqueira, garagem, hall, corredores)',
                '- ATENÇÃO: aplica-se APENAS a áreas comuns. Serviços DENTRO do apartamento seguem o procedimento de ACESSO DE PRESTADORES DE SERVIÇO — sem acompanhamento da zeladora.',
                '- Prestadores em áreas comuns (buffet, decorador, DJ instalando equipamento, manutenção, limpeza pós-evento) NÃO podem ser recebidos pelo morador.',
                '- Acompanhamento OBRIGATÓRIO da zeladora Marta — (44) 90000-0002.',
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
                '- Com reserva confirmada: morador cadastra convidados pelo app ou encaminha lista via WhatsApp com nomes, horário e local.',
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
            ].join('\n'),
        },
    });

    console.log(`✅ Condomínio: ${condExemplo.name}`);

    // -------------------------------------------------------
    // RESIDENTS — substituir phones pelos números reais de teste
    // -------------------------------------------------------
    const residentsData = [
        {
            tenantId: tenant.id,
            condominiumId: condExemplo.id,
            name: 'Matheus Ramos',
            unit: '101',
            phone: '554490000001',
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

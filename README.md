# Guardian Agent — Backend

Porteiro virtual inteligente via WhatsApp para a **Portaria Exemplo**. Um único número central atende múltiplos condomínios, com meta de **85% de resolução automática**. O agente conversa via WhatsApp, consulta dados do condomínio e executa ações (liberar acesso, abrir chamados, etc.), escalando para um operador humano quando necessário.

### Painel Web

Complementando o agente, um **painel Web** (operadores e qualidade) consome esta API. Hoje cobre **ocorrências** e **dispositivos**, e em breve terá também **estoque** e **dashboard** de acompanhamento.

> **Novo no projeto?** Comece por aqui. Para padrões de arquitetura e estado detalhado das fases, veja [.claude/CLAUDE.md](.claude/CLAUDE.md).

---

## 1. Stack

| Camada | Tecnologia |
|--------|-----------|
| Runtime | Node.js 22 + TypeScript + Express 5 |
| Banco | PostgreSQL + Prisma ORM (validação com Yup) |
| LLM | Google Gemini 2.5 Flash via Vertex AI (`@google/genai`, keyless/ADC, região `southamerica-east1`) |
| Fila | Redis + BullMQ (processamento assíncrono e deduplicação) |
| WhatsApp | Meta Cloud API |
| Storage | Google Cloud Storage (keyless/ADC) |
| Deploy | Google Cloud (Cloud Run + Cloud SQL + Memorystore) |

---

## 2. Arquitetura em 1 minuto

O sistema roda como **dois processos separados**, ambos compilados do mesmo código-fonte:

- **API** ([src/server.ts](src/server.ts)) — recebe webhooks (WhatsApp/Situator), serve as rotas REST e enfileira o trabalho pesado.
- **Worker** ([src/worker.ts](src/worker.ts)) — consome a fila do Redis (BullMQ) e roda o pipeline do LLM, envio de mensagens, review e retenção LGPD.

Para o fluxo completo do WhatsApp funcionar em dev, **os dois processos precisam estar rodando**.

Os módulos de domínio (em [src/modules/](src/modules/)) seguem o padrão **CSMR — Controller → Service → Model → Repository**. Regra de ouro: lógica de negócio nunca mora no repositório, e toda query inclui `tenantId`.

---

## 3. Pré-requisitos

- **Node.js 22** (o CI usa 20; o Docker de produção usa 22 — use 22 localmente)
- **Docker + Docker Compose** (sobe Postgres e Redis locais)
- **Google Cloud SDK (`gcloud`)** — necessário para o LLM (Gemini/Vertex AI) e GCS, que são keyless via ADC
- Acesso ao repositório GitHub e a um projeto GCP (de dev ou compartilhado)

---

## 4. Setup local (passo a passo)

```bash
# 1. Instalar dependências
npm install

# 2. Subir Postgres (porta 5433) e Redis (porta 6379)
docker compose up -d

# 3. Criar o .env a partir do template e preencher os valores
cp .env.example .env
#    -> Veja a seção 5 abaixo para o mínimo necessário em dev

# 4. Autenticar no Google Cloud (necessário para o LLM e o GCS)
gcloud auth application-default login

# 5. Aplicar as migrations e gerar o Prisma Client
npx prisma migrate dev

# 6. Popular o banco com dados de teste (tenant, operadores, 3 condomínios)
npm run seed
```

### Rodando a aplicação

Abra **dois terminais**:

```bash
# Terminal 1 — API (porta 3000)
npm run dev

# Terminal 2 — Worker (fila/LLM)
npm run dev:worker
```

---

## 5. Variáveis de ambiente (mínimo para dev)

O arquivo [.env.example](.env.example) documenta todas as variáveis. Pontos de atenção para subir rápido em dev:

- `DATABASE_URL` — aponta para a porta **5433** (a do docker-compose), não a 5432 padrão.
- `SITUATOR_USE_MOCK="true"` — usa o `SituatorMockRepository` e dispensa credenciais reais do Situator.
- `GCP_PROJECT_ID` — obrigatório para o pipeline do LLM. Gemini/Vertex e GCS são **keyless** (autenticam via ADC, sem chave no `.env`).
- `JWT_SECRET` — qualquer string forte para dev.
- Credenciais da **Meta Cloud API** (`META_*`) só são necessárias para testar o fluxo real de WhatsApp ponta a ponta.

> ⚠️ **Segredos nunca vão para o git.** O `.env` real é compartilhado por um canal seguro entre os desenvolvedores. Não suba tokens da Meta, JWT ou Situator no repositório.

---

## 6. Testes

```bash
npm test            # suíte completa (sem dependências externas; usa ioredis-mock)
npm run test:unit       # unitários + validação + CircuitBreaker
npm run test:agent      # SystemPromptBuilder, ConversationService, ToolExecutorService
npm run test:security   # tenant isolation, HMAC, rate limit
npm run test:integration
```

O CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) roda em push para `developer`/`main` e em PRs para `main`: `build` + `npm audit --audit-level=high` (bloqueia em vulnerabilidade HIGH+) + `npm test`.

---

## 7. Mapa do repositório (além de `src`)

| Caminho | O que é |
|---------|---------|
| [prisma/schema.prisma](prisma/schema.prisma) | Fonte da verdade do domínio (~20 modelos) |
| [prisma/migrations/](prisma/migrations/) | Migrations versionadas — `npx prisma migrate dev` aplica |
| [prisma/seed.ts](prisma/seed.ts) | Dados de teste (`npm run seed`) |
| [scripts/](scripts/) | Utilitários operacionais e de diagnóstico (webhook do Situator, reset de sessão, inspeção de dados) |
| [deploy/gcp/](deploy/gcp/) | Runbooks de deploy no Google Cloud (execução manual) |
| [Dockerfile](Dockerfile) | Imagem multi-stage de produção |
| [.github/workflows/ci.yml](.github/workflows/ci.yml) | Pipeline de CI |
| [.claude/CLAUDE.md](.claude/CLAUDE.md) | Padrões de arquitetura + estado das fases (escrito para agentes de IA) |
| [.claude/docs/context/security_audit/](.claude/docs/context/security_audit/) | Threat models e auditorias OWASP por módulo |
| [.specs/features/](.specs/features/) | Specs por feature (contexto, plano, design, tasks) — o "porquê" de cada decisão |

> O painel web é um **repositório separado** (`frontend-portaria`) e consome os módulos Occurrence/Device.

---

## 8. Scripts úteis

| Comando | Para quê |
|---------|----------|
| `npm run dev` | API com hot-reload |
| `npm run dev:worker` | Worker (fila/LLM) com hot-reload |
| `npm run seed` | Popular banco de dev |
| `npm run seed:partners` | Criar operadores parceiros (QUALITY) |
| `npm run dev:reset-session` | Resetar uma sessão de conversa em dev |
| `npm run setup:webhook` | Registrar o webhook do Situator |
| `npm run build` | Compilar TypeScript → `dist/` |

---

## 9. Segurança

Antes de abrir o primeiro PR, leia o [SECURITY.md](SECURITY.md) — o guia de práticas de código seguro do projeto (checklist de PR, modelo de isolamento tenant/condomínio, trust boundary do LLM). Em resumo:

- **`tenantId` em toda query** — é uma parede dura, não um detalhe.
- **Nunca confie em ids vindos do LLM** — `tenant`/`condomínio`/`morador` vêm sempre do contexto do servidor.
- **Valide referências pela hierarquia** via `TenantReferenceValidator` (o filho deve pertencer ao condomínio passado).

Os threat models e auditorias OWASP por módulo estão em [.claude/docs/context/security_audit/](.claude/docs/context/security_audit/).

## 10. Convenções de trabalho

- **Commits** sempre em **inglês**.
- **Branches:** `main` (estável; só recebe PR de `developer`) e `developer` (desenvolvimento ativo).
- **Padrão CSMR:** Services recebem repositórios via construtor; lógica de negócio nunca no repositório.
- **Fluxo de desenvolvimento:** começar com `InMemoryRepository` → fechar o CRUD → testar → só então o `PrismaRepository`.
- **Multi-tenant:** toda query carrega `tenantId`.
- **Documentação:** atualizar os docs em `.claude/docs/context/` após decisões relevantes.

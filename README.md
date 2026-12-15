# Guardian Agent — API e worker

Agente de IA para WhatsApp feito para uma empresa de portaria remota de condomínios. O morador manda uma mensagem; o agente entende o pedido, consulta os dados do condomínio, executa ações por function calling e passa a conversa para um operador quando não consegue resolver.

Este repositório tem a API e o worker. O painel dos operadores está em [frontend-portaria](https://github.com/MathArmos/frontend-portaria).

> **Status:** projeto encerrado. Publiquei a API e o worker no Google Cloud Run, num ambiente com o número de teste da Meta. O agente nunca teve usuários reais, e a infraestrutura foi removida em 08/2026. Detalhes em [Status](#status).

## Contexto

Trabalhei no suporte de uma empresa de portaria remota que atende cerca de 60 condomínios. Os moradores falam com a portaria pelo WhatsApp, e pedidos como pré-cadastrar um visitante, pedir um controle do portão ou saber de uma ocorrência são tratados por operadores.

Levantei os requisitos com a empresa e especifiquei cada funcionalidade antes de codar (spec-driven development). O agente atende esses pedidos e passa a conversa para um operador quando falha, quando o pedido sai do que ele sabe fazer ou quando o morador pede.

## O que o agente faz

O modelo (Gemini 2.5 Flash no Vertex AI) tem 8 tools:

| Tool | O que faz |
|---|---|
| `preregisterVisitor` | Pré-cadastra visitante, prestador de serviço ou corretor. Não libera entrada: a portaria libera quando a pessoa chega. |
| `queryResidentDevice` | Consulta o status da tag e do controle do morador. |
| `initiateControlRequest` | Começa o pedido de controle veicular e manda ao morador os campos a preencher. |
| `openControlRequest` | Envia os campos coletados e abre uma ocorrência para os operadores. |
| `initiatePedestrianTagRequest` | Começa o pedido de tag de pedestre. |
| `openPedestrianTagRequest` | Envia os campos coletados e abre uma ocorrência. |
| `queryPendingRequests` | Lista as ocorrências abertas do morador. |
| `queryFrequentVisitors` | Lista os visitantes frequentes do morador. |

A resposta sai em várias mensagens curtas, com confirmação de leitura e uma pausa proporcional ao tamanho de cada texto. Cada condomínio pode ter um perfil de personalidade (nome do agente, tom, uso de emoji). Depois que um operador resolve um atendimento, o worker manda ao morador uma pesquisa de avaliação.

## Arquitetura

A API e o worker são dois processos do mesmo código. A API recebe os webhooks e as rotas REST e publica jobs; o worker processa as conversas.

```mermaid
flowchart LR
    M[Morador no WhatsApp] --> META[WhatsApp Cloud API]
    META -->|webhook com assinatura HMAC| API[API Express]
    API -->|publica job| Q[[Fila: BullMQ ou Pub/Sub]]
    Q --> W[Worker]
    W <-->|function calling| G[Gemini 2.5 Flash no Vertex AI]
    W --> DB[(PostgreSQL)]
    W -.->|implementada, não conectada| SIT[Situator]
    W -->|respostas| META
    P[Painel dos operadores] -->|REST com JWT| API
    API --> DB
```

### Fluxo de uma mensagem

```mermaid
flowchart TD
    A[Mensagem do morador] --> B[Resolve morador, condomínio e sessão pelo telefone]
    B --> C{Pediu atendimento humano?}
    C -- sim --> X[Escalona para um operador]
    C -- não --> D[Chamada ao Gemini com as 8 tools]
    D --> E{O modelo pediu tools?}
    E -- sim --> F{Passou de 5 rodadas?}
    F -- sim --> Y[Mensagem de fallback e escalonamento]
    F -- não --> H[Executa as tools com o contexto do servidor]
    H --> D
    E -- não --> I[Chamada final sem tools, com JSON Schema]
    I --> J{JSON válido e não vazio?}
    J -- não --> Y
    J -- sim --> K[Envia a sequência de mensagens]
```

Os motivos de escalonamento ficam registrados: `loop_limit` (passou de 5 rodadas), `llm_error` (erro na chamada ao modelo), `tool_error` (uma tool falhou; o morador recebe a resposta e a conversa vai para um operador) e `parse_error` (JSON inválido ou vazio).

## Decisões técnicas

| Decisão | Motivo |
|---|---|
| Interface `ILLMService` entre o pipeline e o provedor do modelo | O projeto começou com a OpenAI (04/2026) e passou para o Gemini 2.5 Flash no Vertex AI (06/2026). A troca ficou no adaptador (`GeminiService`); o resto do pipeline depende só da interface. <!-- PENDENTE: motivo da troca da OpenAI pelo Gemini --> No Vertex AI, a API autentica pela conta de serviço, sem chave no `.env`. |
| Loop de function calling limitado a 5 rodadas (`MAX_TOOL_ROUNDS`) | Um modelo que insiste em chamar tools não prende a conversa: passou do limite, o morador recebe uma mensagem de fallback e a conversa vai para um operador. |
| Resposta final numa chamada sem tools, com structured output (`responseMimeType: application/json` e `responseSchema`) | Sem tools, a última chamada não consegue disparar outra ação. O schema garante o formato da sequência de mensagens; JSON inválido ou vazio vira fallback e escalonamento. |
| Timeout de 15 s e circuit breaker nas chamadas ao Gemini; circuit breaker também na Meta e no Situator | O SDK do Gemini não tem timeout padrão, e uma chamada travada prenderia o worker. Com o circuito aberto, as chamadas falham rápido e a conversa escala. |
| Identidade e escopo vêm do servidor, nunca dos argumentos do modelo | O morador é identificado pelo telefone. As tools usam o `tenantId`, o `condominiumId` e o `residentId` do contexto, então o modelo não consegue consultar dados de outro apartamento. |
| Bloqueio de morador fora do alcance do modelo | A modelagem de ameaças (OWASP) mostrou que, com prompt injection, o modelo podia acionar o bloqueio de um morador pelo chat (TM-002). Tirei essa ação das tools: ela só existe por ocorrência e por um endpoint autenticado do operador. |
| Texto do morador entre delimitadores `<user_message>`, e FAQ e procedimentos entre `<faq>` e `<procedures>` | Mitigação de prompt injection: o system prompt manda tratar o conteúdo delimitado como dado, não como instrução. |
| Dados pessoais fora dos resultados das tools | `sanitizeToolResult` tira CPF, e-mail, telefone, documento e nomes do que volta para o modelo. |
| Filas atrás da interface `IJobPublisher`, com BullMQ e Pub/Sub (`QUEUE_TRANSPORT`) | <!-- PENDENTE: confirmar esta frase --> Push em vez de pull: o Pub/Sub e o Cloud Tasks chamam o worker por HTTP quando há trabalho, em vez de um worker ligado consumindo a fila. As rotas de push exigem token OIDC. Em dev, o BullMQ com Redis continua funcionando. |
| Locks, deduplicação, rate limit e estado da conversa no Postgres | Começaram no Redis. Passaram para tabelas próprias (`Marker`, `RateLimitHit`, `ConversationState`), e com o transporte Pub/Sub o sistema roda sem Redis. |
| Webhook da Meta com assinatura HMAC e rate limit por telefone | Só a Meta consegue enfileirar mensagens, e um número que manda mensagens demais é barrado antes de chegar ao modelo. |
| Multi-tenant com `tenantId` em toda query | Isolamento entre empresas de portaria. Hoje há um tenant, definido por `TENANT_ID`; o [SECURITY.md](SECURITY.md) lista o que precisa mudar antes de um segundo. |
| Retenção de mensagens pela LGPD | As mensagens são apagadas depois de um prazo configurável (`LGPD_RETENTION_DAYS_MESSAGES`, de 30 a 3.650 dias) por uma tarefa agendada. |
| Camadas Controller → Service → Model → Repository, com repositórios em memória | A regra de negócio fica no service, e os testes rodam sem banco. |

## Stack

Node.js 22, TypeScript, Express 5, PostgreSQL, Prisma, Yup, Gemini 2.5 Flash (`@google/genai`, Vertex AI), WhatsApp Cloud API, BullMQ e Redis, Pub/Sub e Cloud Tasks, Jest e Supertest, GitHub Actions, Docker.

## Como rodar localmente

Pré-requisitos: Node.js 22 e Docker. Para o agente responder de verdade, também é preciso um projeto no Google Cloud com a Vertex AI ativada e um app da Meta com número de teste. Os testes não precisam de nada disso.

```bash
npm install
docker compose up -d       # Postgres na porta 5433 e Redis na 6379
cp .env.example .env       # veja as observações abaixo
npx prisma migrate dev
npm run seed               # tenant, operadores e 3 condomínios fictícios; imprime o TENANT_ID
npm run dev                # API na porta 3000
npm run dev:worker         # worker, em outro terminal
```

Observações sobre o `.env`:

- `DATABASE_URL`: use `postgresql://guardian:guardian@localhost:5433/guardian_db?schema=public`, que é o banco do `docker-compose.yml`.
- `TENANT_ID`: copie o valor que o `npm run seed` imprime.
- A API valida as variáveis no boot. `JWT_SECRET` (32 caracteres ou mais), `ADMIN_SECRET`, `META_*`, `SITUATOR_*`, `GCP_PROJECT_ID`, `GCS_BUCKET` e `GEMINI_MODEL` precisam ter valor. Sem Meta e sem Situator reais, use valores quaisquer e `SITUATOR_USE_MOCK="true"`.
- O Gemini e o Cloud Storage autenticam por ADC: rode `gcloud auth application-default login`.

O seed cria o operador `carlos@portaria.example` com a senha `Operador@123`, que serve para entrar no painel em dev.

## Testes

```bash
npm test                   # suíte completa, sem banco, Redis nem serviços externos
npm run test:unit
npm run test:agent         # SystemPromptBuilder, ConversationService, ToolExecutorService
npm run test:security      # isolamento de tenant, HMAC, rate limit
npm run test:integration
```

Resultado do `npm test` em 15/12/2026: 102 suítes e 985 testes, com 984 passando e 1 pulado (ele precisa de um Redis real).

O GitHub Actions roda em push e em pull request: build, `npm audit --audit-level=high` e testes. A auditoria de dependências não bloqueia o pipeline (`continue-on-error`): ela só avisa. Os commits seguem Conventional Commits (commitlint e husky), e as versões saem pelo release-please.

## Estrutura

| Caminho | O que tem |
|---|---|
| `src/modules/agent/` | O agente: `conversation` (pipeline e envio), `llm` (interface e Gemini), `prompt`, `tools` e `review` |
| `src/modules/` | Os demais domínios: WhatsApp, Situator, escalonamento, ocorrências, dispositivos, moradores, operadores e outros |
| `src/lib/` | Circuit breaker, transporte de filas, health checks (`/healthz` e `/readyz`), rate limit e configuração |
| `src/routes/push.ts` | Rotas que o Pub/Sub, o Cloud Tasks e o Cloud Scheduler chamam, protegidas por OIDC |
| `prisma/` | Schema (22 modelos), 43 migrations e seed |
| `docs/` | Duas specs e o modelo de ameaças do agente |
| `SECURITY.md` | Regras de código seguro do projeto |

## Status

- Projeto independente, de 02/2026 a 06/2026.
- Publiquei a API e o worker no Cloud Run, com Cloud SQL e Secret Manager. O ambiente usava o número de teste da Meta, e o agente nunca teve usuários reais.
- A infraestrutura no Google Cloud foi removida em 08/2026. Nada está no ar.
- Situator (sistema de controle de acesso da portaria): integração implementada, não conectada. O código tem o cliente HTTP, o webhook de eventos e o rate limiter, mas o ambiente nunca apontou para um Situator real. Em dev, `SITUATOR_USE_MOCK` usa um repositório simulado.
- A empresa, os condomínios, as pessoas e os telefones deste repositório são fictícios.
- Este repositório é uma cópia do repositório de trabalho, com o histórico filtrado: saíram os documentos internos e os dados do cliente.
- Usei o Claude Code no desenvolvimento; os commits feitos com ele têm o trailer `Co-Authored-By: Claude`.

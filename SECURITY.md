# Segurança — Guia de Práticas (Guardian Agent)

Guia **para quem escreve código** no projeto. O objetivo é simples: não reintroduzir as falhas que a auditoria já fechou. Não é uma política de divulgação de vulnerabilidade — é o conjunto de regras que todo PR deve respeitar.

> **Referência profunda:** os threat models e auditorias OWASP por módulo vivem em [.claude/docs/context/security_audit/](.claude/docs/context/security_audit/). O índice mestre (estado, tiers, achados transversais) é o [security_audit_order.md](.claude/docs/context/security_audit/security_audit_order.md). Este guia é o resumo acionável; aquele é a evidência.

---

## 1. O modelo de isolamento (entenda antes de tudo)

O sistema é **multi-tenant**: um `tenant` é uma empresa de portaria (hoje, a Portaria Exemplo); dentro de um tenant existem vários `condomínios`. **São dois níveis com garantias diferentes** — esta é a parte que mais confunde:

- **`tenantId` é uma parede dura.** Toda query ao banco carrega `tenantId`. Cruzar isso é um bug de IDOR e foi o foco das auditorias. Não existe leitura/escrita "global".
- **O condomínio é isolado pelo *contexto confiável*, não por uma parede de query.** No fluxo do morador (WhatsApp), `condominiumId` e `residentId` são resolvidos **no servidor a partir do telefone** ([ConversationService.ts:158-170](src/modules/agent/conversation/services/ConversationService.ts#L158)) e fixados no contexto. As tools do agent consultam por esses ids do contexto — **nunca** por ids que o LLM forneça.
- **Condomínio NÃO é fronteira de autorização entre operadores.** O modelo `Operator` só tem `tenantId` ([schema.prisma](prisma/schema.prisma)) — um operador enxerga todos os condomínios do seu tenant, por design. Se um dia precisar restringir um operador a um condomínio, isso exige adicionar `condominiumId` à camada de autorização (não existe hoje).

---

## 2. Regras invioláveis (checklist de PR)

Antes de abrir um PR, confira:

1. **`tenantId` em toda query.** Nenhum `findById`/`update`/`delete`/`deleteMany` resolve por `id` sozinho. O escopo de tenant é parte do contrato do repositório, não um detalhe.
2. **Nunca confie em ids vindos do LLM.** `tenantId`, `condominiumId`, `residentId`, `apartmentId` vêm **sempre** do contexto do servidor (`ToolExecutionContext`), nunca dos argumentos que o modelo gera. Veja [ToolExecutorService.ts](src/modules/agent/tools/services/ToolExecutorService.ts) como referência.
3. **Valide referências pela hierarquia, não só pelo tenant.** Ao criar algo que referencia condomínio + morador/apartamento, use o [TenantReferenceValidator](src/shared/validation/TenantReferenceValidator.ts). Ele garante que o filho pertence ao condomínio passado (não basta os dois existirem no tenant). Cross-tenant → `404`; combinação inválida dentro do tenant → `422`.
4. **Schemas Yup com `.strict()` + `.noUnknown()`** e ids como `.uuid()`. Use o [OccurrenceSchema](src/modules/occurrence/controllers/schemas/OccurrenceSchema.ts) como baseline.
5. **Rotas protegidas têm `authenticate` + `requireRole` + rate limiter.** Não registre rota nova sem o middleware (ver [routes/index.ts](src/routes/index.ts)).
6. **Erros não vazam internals.** Use o `ErrorHandler` central; nunca devolva `err.message` cru ao cliente. Logue eventos de segurança com email/telefone hasheado, nunca em claro.
7. **Segredos só via env/Secret Manager.** Nada de credencial hardcoded; o `.env` real nunca vai ao git.

---

## 3. O trust boundary do LLM

O agente do WhatsApp é uma fronteira de confiança: a entrada é texto livre de um usuário, e o LLM pode ser induzido (prompt injection). Regras específicas:

- O LLM **decide intenção**, mas **não fornece identidade nem escopo**. Quem o morador é (e a que condomínio pertence) é resolvido pelo telefone, no servidor.
- Tools que leem dados (`queryResidentDevice`, `queryFrequentVisitors`, etc.) usam `context.residentId` — não aceitam um id alvo do modelo.
- Ações de alto impacto (ex.: bloqueio/exclusão de morador) **não são tools do agent** — foram removidas (TM-002) e só existem via ocorrência + endpoint REST autenticado.

---

## 4. Backlog multi-tenant diferido (ler antes do 2º tenant)

Alguns pontos são corretos **só porque existe um único tenant hoje** (`tenantId` vem do env `TENANT_ID`). Eles viram vulnerabilidade cross-tenant no instante em que um segundo tenant entrar. Estão registrados, com gatilho de ativação, em [deferred_multi_tenant_backlog.md](.claude/docs/context/security_audit/deferred_multi_tenant_backlog.md) (DMT-01…04). **Antes de ligar multi-tenant real, todos precisam ser fechados.**

---

## 5. Ferramentas e cadência

- **Auditar um módulo:** skill `/guardian-security` (sweep OWASP S1–S15) ou `/security-threat-model` (entry points / async / LLM / trust boundaries).
- **Remediar:** cada achado vira tarefa via `/tlc-spec-driven`. Fixes são out-of-scope da auditoria em si.
- **Cadência:** auditoria trimestral. Próxima janela: **2026-08-30** (alinhar com a auditoria de acoplamento, 2026-08-20).
- **Estado atual e gaps abertos:** [security_audit_order.md](.claude/docs/context/security_audit/security_audit_order.md) — inclui o único módulo nunca modelado (`apartment`) e os achados transversais.

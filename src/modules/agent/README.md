# Agent Module

Porteiro virtual IA via WhatsApp. Split em 5 sub-componentes-folha.

## Estrutura

```
agent/
├── conversation/   ← entry point: processa mensagem recebida, orquestra sessão
│   ├── services/
│   │   ├── ConversationService.ts       # loop principal (LLM + tools + dispatch)
│   │   └── MessageDispatcherService.ts  # envio com delay/simulação de digitação
│   └── __tests__/
├── tools/          ← execução de function calls do LLM
│   ├── services/
│   │   └── ToolExecutorService.ts
│   ├── ToolDefinitions.ts               # schemas enviados ao LLM
│   └── __tests__/
├── prompt/         ← construção do system prompt
│   ├── services/
│   │   └── SystemPromptBuilder.ts
│   └── __tests__/
├── llm/            ← adaptador de modelo de linguagem
│   ├── interfaces/
│   │   └── ILLMService.ts               # contrato agnóstico de provider
│   ├── services/
│   │   └── GeminiService.ts
│   └── __tests__/
├── review/         ← despacho de HSM de avaliação (pós-escalação, D+1)
│   ├── services/
│   │   └── ReviewDispatchService.ts
│   └── factories/
│       └── ReviewDispatchFactory.ts
├── models/
│   └── AgentDTOs.ts                     # tipos compartilhados (LLMMessage, etc.)
└── factories/
    └── AgentFactory.ts                  # único ponto de wiring (DI manual)
```

## Hierarquia de imports (sem ciclos)

```
llm       ← (nada dentro de agent/)
tools     ← llm, models
prompt    ← (nada dentro de agent/)
conversation ← tools, prompt, llm, models
review    ← (nada dentro de agent/)
```

`AgentFactory` é o único arquivo autorizado a importar de múltiplos sub-componentes
e de Services concretos de outros módulos.

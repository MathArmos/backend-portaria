# Documentos de trabalho

Três documentos do repositório privado em que o projeto foi desenvolvido, mantidos no idioma original. Cada um mostra o projeto na data em que foi escrito; o código mudou depois.

| Arquivo | O que é | Data |
|---|---|---|
| [spec-function-calling.md](spec-function-calling.md) | Spec do loop de function calling: tools, limite de 5 rodadas e escalonamento | 04/2026 |
| [spec-human-conversation-engine.md](spec-human-conversation-engine.md) | Spec da resposta em várias mensagens, com structured output, pausas e perfil de personalidade | 04/2026 |
| [agent-threat-model.md](agent-threat-model.md) | Modelo de ameaças do módulo do agente (OWASP), com o status de cada ameaça | 04/2026, revisado até 05/2026 |

O que mudou depois desses documentos:

- O modelo era da OpenAI. Desde 06/2026 é o Gemini 2.5 Flash no Vertex AI: onde os documentos citam `OpenAIService`, hoje é o `GeminiService`.
- As duas tools da spec de function calling (`registrarAcesso` e `cadastrarVisitanteFixo`) deram lugar às 8 tools listadas no [README](../README.md).
- O rate limit e os locks, citados no Redis, passaram para o Postgres.
- Os números de linha citados podem estar desatualizados.
- Os links para outros documentos de trabalho, como a rodada 2 do modelo de ameaças, não funcionam aqui: esses arquivos ficaram no repositório privado.
- Na spec de function calling, "entram em produção" quer dizer que as tools passam a valer no pipeline. O agente nunca teve usuários reais.

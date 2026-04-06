import { LLMToolDefinition } from '../models/AgentDTOs';

export const AGENT_TOOLS: LLMToolDefinition[] = [
  {
    name: 'registrarAcesso',
    description:
      'Registra a entrada de um visitante, prestador de serviço, corretor de imóveis ou ' +
      'visitante da lista fixa do morador. Use quando o morador solicitar liberar ou autorizar ' +
      'a entrada de alguém no condomínio.',
    parameters: {
      type: 'object',
      properties: {
        visitorType: {
          type: 'string',
          enum: ['VISITOR', 'SERVICE_PROVIDER', 'GUEST_LIST', 'REAL_ESTATE_AGENT'],
          description:
            'Tipo do visitante: VISITOR (visita comum), SERVICE_PROVIDER (prestador de serviço), ' +
            'GUEST_LIST (visitante fixo cadastrado), REAL_ESTATE_AGENT (corretor de imóveis).',
        },
        visitorName: {
          type: 'string',
          description: 'Nome completo do visitante.',
        },
        unit: {
          type: 'string',
          description: 'Unidade de destino (ex: "Apto 101", "Casa 5").',
        },
        document: {
          type: 'string',
          description: 'Documento do visitante (RG ou CPF). Opcional.',
        },
      },
      required: ['visitorType', 'visitorName', 'unit'],
    },
  },
  {
    name: 'cadastrarVisitanteFixo',
    description:
      'Cadastra ou atualiza uma pessoa como visitante frequente do morador (familiar, diarista, ' +
      'cuidador, etc.). Use quando o morador quiser registrar alguém para visitas recorrentes.',
    parameters: {
      type: 'object',
      properties: {
        name: {
          type: 'string',
          description: 'Nome completo do visitante frequente.',
        },
        alias: {
          type: 'string',
          description: 'Apelido ou forma como o morador se refere à pessoa (ex: "minha mãe", "faxineira").',
        },
        phone: {
          type: 'string',
          description: 'Número de telefone do visitante. Opcional.',
        },
        document: {
          type: 'string',
          description: 'CPF ou RG do visitante. Opcional.',
        },
      },
      required: ['name'],
    },
  },
];

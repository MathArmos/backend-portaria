import { LLMToolDefinition } from '../models/AgentDTOs';

export const AGENT_TOOLS: LLMToolDefinition[] = [
  {
    name: 'registerAccess',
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
    name: 'queryResidentDevice',
    description:
      'Consulta o status do dispositivo de acesso (tag, controle) do morador atual. ' +
      'Usar quando o morador perguntar sobre controle, tag ou prazo de entrega do dispositivo.',
    parameters: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  {
    name: 'registerFrequentVisitor',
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
  {
    name: 'openTagRequestOccurrence',
    description:
      'Opens an occurrence of type SOLICITACAO_TAG when the resident reports a problem with their ' +
      'access tag or remote control (not working, lost, damaged, etc.). ' +
      'Use only for access device issues — do not use for other occurrence types.',
    parameters: {
      type: 'object',
      properties: {
        reason: {
          type: 'string',
          description: 'Description of the problem reported by the resident (minimum 5 characters).',
        },
      },
      required: ['reason'],
    },
  },
  {
    name: 'queryPendingRequests',
    description:
      'Consulta os chamados e solicitações abertas do morador atual. ' +
      'Use quando o morador mencionar pendências, solicitações em aberto, status de chamados ou ' +
      'quando o comportamento de consulta estiver ativo e o assunto puder estar relacionado a um chamado existente. ' +
      'Não requer parâmetros — o contexto já identifica o morador.',
    parameters: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  {
    name: 'queryFrequentVisitors',
    description:
      'Retorna a lista de visitantes frequentes cadastrados pelo morador atual (familiares, diaristas, cuidadores, etc.). ' +
      'Use quando o morador mencionar um visitante fixo e for necessário confirmar o cadastro antes de registrar acesso.',
    parameters: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
];

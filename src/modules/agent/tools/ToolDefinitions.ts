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
    name: 'openControlRequest',
    description:
      'Opens a SOLICITACAO_CONTROLE occurrence when the resident requests a new vehicle ' +
      'remote control or tag. Collect all required fields conversationally before calling. ' +
      'Confirm the plate number with the resident before submitting. ' +
      'Do NOT ask for unit or block — already on the resident profile.',
    parameters: {
      type: 'object',
      properties: {
        beneficiaryName: {
          type: 'string',
          description: 'Nome de quem vai usar o controle.',
        },
        hasExistingDevice: {
          type: 'boolean',
          description: 'Morador já possui controle/tag?',
        },
        blockExisting: {
          type: 'boolean',
          description: 'Bloquear o dispositivo anterior? false if hasExistingDevice=false.',
        },
        vehicleModel: {
          type: 'string',
          description: 'Modelo do veículo (ex: Civic, Gol).',
        },
        vehicleBrand: {
          type: 'string',
          description: 'Marca do veículo (ex: Honda, Volkswagen).',
        },
        vehiclePlate: {
          type: 'string',
          description: 'Placa do veículo.',
        },
        vehicleColor: {
          type: 'string',
          description: 'Cor do veículo.',
        },
      },
      required: ['beneficiaryName', 'hasExistingDevice', 'blockExisting', 'vehicleModel', 'vehicleBrand', 'vehiclePlate', 'vehicleColor'],
    },
  },
  {
    name: 'openPedestrianTagRequest',
    description:
      'Opens a SOLICITACAO_TAG_PEDESTRE occurrence when the resident requests a new pedestrian ' +
      'access tag. Collect all required fields conversationally before calling. ' +
      'Do NOT ask for unit or block.',
    parameters: {
      type: 'object',
      properties: {
        beneficiaryName: {
          type: 'string',
          description: 'Nome de quem vai usar a tag.',
        },
        hasExistingTag: {
          type: 'boolean',
          description: 'Morador já possui tag pedestre?',
        },
        blockExisting: {
          type: 'boolean',
          description: 'Bloquear a tag anterior? false if hasExistingTag=false.',
        },
      },
      required: ['beneficiaryName', 'hasExistingTag', 'blockExisting'],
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

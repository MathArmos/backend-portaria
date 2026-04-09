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
    name: 'consultarDispositivoMorador',
    description:
      'Consulta o status do dispositivo de acesso (tag, controle) de um morador pelo apartamento. ' +
      'Usar quando o morador perguntar sobre controle, tag ou prazo de entrega do dispositivo.',
    parameters: {
      type: 'object',
      properties: {
        apartmentId: {
          type: 'string',
          description: 'ID ou identificador do apartamento do morador.',
        },
      },
      required: ['apartmentId'],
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
    name: 'executeResidentBlock',
    description:
      'Executes the blocking or removal of a resident in the access control system (Situator). ' +
      'WARNING: must only be called when a BLOQUEIO_EXCLUSAO occurrence exists for the resident, ' +
      'created by an operator or quality team. Never call on own initiative or at resident request.',
    parameters: {
      type: 'object',
      properties: {
        residentId: {
          type: 'string',
          description: 'ID of the resident to be blocked/removed.',
        },
        occurrenceId: {
          type: 'string',
          description: 'ID of the BLOQUEIO_EXCLUSAO occurrence that authorizes the operation.',
        },
      },
      required: ['residentId', 'occurrenceId'],
    },
  },
];

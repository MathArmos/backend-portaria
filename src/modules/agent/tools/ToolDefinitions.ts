import { LLMToolDefinition } from '../models/AgentDTOs';

export const AGENT_TOOLS: LLMToolDefinition[] = [
  {
    name: 'preregisterVisitor',
    description:
      'Cadastra antecipadamente um visitante, prestador de serviço ou corretor de imóveis ' +
      'no sistema do condomínio para que seja reconhecido na chegada. ' +
      'IMPORTANTE: esta ferramenta NÃO libera entrada, NÃO abre portão e NÃO autoriza acesso em ' +
      'tempo real. Apenas insere o cadastro. Quando o visitante chegar fisicamente, a portaria ' +
      'registra a entrada e o morador é notificado automaticamente. Use quando o morador pedir ' +
      'para "cadastrar", "deixar autorizado", "avisar a portaria que vai chegar" alguém.',
    parameters: {
      type: 'object',
      properties: {
        visitorType: {
          type: 'string',
          enum: ['VISITOR', 'SERVICE_PROVIDER'],
          description:
            'Tipo do cadastro: VISITOR (visita comum, familiar, amigo) ou SERVICE_PROVIDER ' +
            '(prestador de serviço, diarista, técnico, corretor).',
        },
        visitorName: {
          type: 'string',
          description: 'Nome completo do visitante.',
        },
        document: {
          type: 'string',
          description:
            'Documento do visitante (CPF ou RG). Opcional para VISITOR; recomendado para SERVICE_PROVIDER.',
        },
        phone: {
          type: 'string',
          description: 'Telefone do visitante. Opcional.',
        },
      },
      required: ['visitorType', 'visitorName'],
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
    name: 'initiateControlRequest',
    description:
      'Inicia o fluxo de solicitação de controle veicular. Chame quando o morador ' +
      'solicitar um novo controle remoto ou tag veicular. NÃO chame `openControlRequest` diretamente — ' +
      'chame esta ferramenta primeiro. Ela enviará o formulário ao morador automaticamente. ' +
      'NÃO chame se o morador apenas perguntar sobre dispositivo existente (status, prazo, defeito) — ' +
      'use queryResidentDevice nesses casos. NÃO chame mais de uma vez por solicitação.',
    parameters: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  {
    name: 'initiatePedestrianTagRequest',
    description:
      'Inicia o fluxo de solicitação de tag pedestre. Chame quando o morador solicitar ' +
      'uma nova tag de acesso pedestre. NÃO chame `openPedestrianTagRequest` diretamente — chame ' +
      'esta ferramenta primeiro. ' +
      'NÃO chame se o morador apenas perguntar sobre tag existente (status, prazo, defeito). ' +
      'NÃO chame mais de uma vez por solicitação.',
    parameters: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  {
    name: 'openControlRequest',
    description:
      'Submete campos coletados para a solicitação de controle veicular. Chame com TODOS os campos que ' +
      'você conseguir extrair da resposta do morador. O sistema mergeia os campos entre turnos e retorna ' +
      '`complete: false` com `missing: [...]` se ainda faltam campos, ou `complete: true` com ' +
      '`occurrenceId` quando concluído. Continue chamando a cada nova mensagem com novos campos. ' +
      'NUNCA informe ao morador que a solicitação foi registrada até receber `occurrenceId` na resposta. ' +
      'NÃO chame se `initiateControlRequest` ainda não foi chamada nesta sessão.',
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
      required: [],
    },
  },
  {
    name: 'openPedestrianTagRequest',
    description:
      'Submete campos coletados para a solicitação de tag pedestre. Chame com TODOS os campos que ' +
      'você conseguir extrair da resposta do morador. O sistema mergeia os campos entre turnos e retorna ' +
      '`complete: false` com `missing: [...]` se ainda faltam campos, ou `complete: true` com ' +
      '`occurrenceId` quando concluído. Continue chamando a cada nova mensagem com novos campos. ' +
      'NUNCA informe ao morador que a solicitação foi registrada até receber `occurrenceId` na resposta. ' +
      'NÃO chame se `initiatePedestrianTagRequest` ainda não foi chamada nesta sessão.',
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
      required: [],
    },
  },
  {
    name: 'queryPendingRequests',
    description:
      'Consulta as ocorrências abertas do morador atual (solicitações de controle, tag, e outros problemas operacionais). ' +
      'Use quando o morador mencionar pendências, solicitações em aberto, status de ocorrências ou ' +
      'quando o comportamento de consulta estiver ativo e o assunto puder estar relacionado a uma ocorrência existente. ' +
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
      'Use quando o morador perguntar sobre seus visitantes cadastrados ou quiser saber quem está na lista.',
    parameters: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
];

import { sanitizeToolResult, ToolResult } from '../services/ToolExecutorService';

interface ToolEntry {
  name: string;
  mockResult: ToolResult;
}

const TOOLS: ToolEntry[] = [
  {
    name: 'registerAccess',
    mockResult: {
      success: true,
      data: { situatorRef: 'REF-001', visitorName: 'João Silva', type: 'VISITOR' },
    },
  },
  {
    name: 'registerFrequentVisitor',
    mockResult: {
      success: true,
      data: { id: 'fv-1', name: 'Ana Frequent', alias: 'Anna', visitorName: 'Ana' },
    },
  },
  {
    name: 'queryFrequentVisitors',
    mockResult: {
      success: true,
      data: { visitors: [{ id: 'fv-x', name: 'Ana', alias: 'Anna', residentName: 'Matheus' }] },
    },
  },
  {
    name: 'queryPendingRequests',
    mockResult: {
      success: true,
      data: {
        items: [{ id: 'o1', type: 'SOLICITACAO_CONTROLE', resident: { id: 'r1', name: 'Ana' } }],
      },
    },
  },
  {
    name: 'queryResidentDevice',
    mockResult: {
      success: true,
      data: {
        devices: [
          { type: 'TAG', serial: 'SN-001', status: 'ACTIVE', whatsappJid: '5511999@s.net' },
        ],
      },
    },
  },
  {
    name: 'preregisterVisitor',
    mockResult: {
      success: true,
      data: { id: 'prereg-1', beneficiaryName: 'Maria', email: 'maria@test.com' },
    },
  },
  {
    name: 'openControlRequest',
    mockResult: {
      success: true,
      data: {
        occurrenceId: 'occ-1',
        message: 'Registrado',
        residentName: 'Roberto',
        cpf: '111.222.333-44',
      },
    },
  },
  {
    name: 'openPedestrianTagRequest',
    mockResult: {
      success: true,
      data: {
        occurrenceId: 'occ-2',
        message: 'Tag solicitada',
        visitorName: 'Carlos',
        phone: '11999',
      },
    },
  },
];

const PII_REGEX =
  /"(name|cpf|email|phone|document|visitorName|beneficiaryName|residentName|whatsappJid)":/;

describe('sanitizeToolResult — per-tool snapshot', () => {
  it.each(TOOLS)('strips PII from $name result', ({ name: _toolName, mockResult }) => {
    const sanitized = sanitizeToolResult(mockResult);
    expect(sanitized).toMatchSnapshot();
    expect(JSON.stringify(sanitized)).not.toMatch(PII_REGEX);
  });
});

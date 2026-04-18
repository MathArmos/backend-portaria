import { sanitizeToolResult } from '../ToolExecutorService';

describe('sanitizeToolResult', () => {

  it('removes cpf, email, phone and document from a flat object', () => {

    const input = {
      name: 'João Silva',
      cpf: '123.456.789-00',
      email: 'joao@email.com',
      phone: '5511999990000',
      document: '123456789',
      id: 'abc-123',
    };

    const result = sanitizeToolResult(input) as Record<string, unknown>;

    expect(result.name).toBe('João Silva');
    expect(result.id).toBe('abc-123');
    expect(result).not.toHaveProperty('cpf');
    expect(result).not.toHaveProperty('email');
    expect(result).not.toHaveProperty('phone');
    expect(result).not.toHaveProperty('document');
  });

  it('removes PII fields from nested objects while preserving safe fields', () => {

    const input = {
      success: true,
      data: {
        resident: {
          name: 'Maria Souza',
          cpf: '987.654.321-00',
          unit: '42B',
        },
        email: 'contact@condo.com',
      },
    };

    const result = sanitizeToolResult(input) as Record<string, unknown>;
    const data = result.data as Record<string, unknown>;
    const resident = data.resident as Record<string, unknown>;

    expect(resident.name).toBe('Maria Souza');
    expect(resident.unit).toBe('42B');
    expect(resident).not.toHaveProperty('cpf');
    expect(data).not.toHaveProperty('email');
    expect(result.success).toBe(true);
  });

  it('sanitizes each item in an array of objects', () => {

    const input = [
      { name: 'Carlos', phone: '5511888880000', alias: 'Carlão' },
      { name: 'Ana', document: '111222333', alias: null },
    ];

    const result = sanitizeToolResult(input) as Record<string, unknown>[];

    expect(result[0].name).toBe('Carlos');
    expect(result[0].alias).toBe('Carlão');
    expect(result[0]).not.toHaveProperty('phone');

    expect(result[1].name).toBe('Ana');
    expect(result[1].alias).toBeNull();
    expect(result[1]).not.toHaveProperty('document');
  });
});

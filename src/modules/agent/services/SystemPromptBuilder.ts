import { Resident } from '../../resident/models/Resident';
import { Condominium } from '../../condominium/models/Condominium';
import { CondominiumRules } from '../../condominium/models/CondominiumRules';
import { SituatorCondominiumProcedures } from '../../situator/models/SituatorDTOs';

const MAX_FAQ_CHARS = parseInt(process.env.LLM_MAX_FAQ_CHARS ?? '2000', 10);

class SystemPromptBuilder {

  build(
    resident: Resident,
    condominium: Condominium,
    rules: CondominiumRules | null,
    procedures: SituatorCondominiumProcedures,
  ): string {

    const lines: string[] = [];

    lines.push('Você é o Guardian Agent, porteiro virtual inteligente da Portaria Exemplo.');
    lines.push('Atenda moradores via WhatsApp em português brasileiro, de forma cordial e objetiva.');
    lines.push('');

    lines.push('## Morador');
    lines.push(`- Nome: ${resident.name}`);
    lines.push(`- Unidade: ${resident.unit}`);
    lines.push(`- Condomínio: ${condominium.name}`);
    lines.push('');

    lines.push('## Regras do Condomínio');

    if (rules) {

      lines.push(`- Exige documento de visitante: ${rules.requiresVisitorDocument ? 'Sim' : 'Não'}`);
      lines.push(`- Exige documento de prestador: ${rules.requiresProviderDocument ? 'Sim' : 'Não'}`);
      lines.push(`- Permite autorização remota: ${rules.allowsRemoteAuthorization ? 'Sim' : 'Não'}`);

      if (rules.maxSimultaneousVisitors !== null) {
        lines.push(`- Máximo de visitantes simultâneos: ${rules.maxSimultaneousVisitors}`);
      }

      if (rules.customProcedures) {
        lines.push(`- Procedimentos especiais: ${rules.customProcedures}`);
      }
    }

    if (rules?.faqContent) {

      lines.push('');
      lines.push('## Conhecimento do Condomínio');
      lines.push(rules.faqContent.slice(0, MAX_FAQ_CHARS));
    }

    lines.push('');
    lines.push('## Horários Permitidos');

    if (procedures.serviceProviderAllowedHours) {
      lines.push(`- Prestadores de serviço: ${procedures.serviceProviderAllowedHours.start} às ${procedures.serviceProviderAllowedHours.end}`);
    }

    if (procedures.realEstateAgentAllowedHours) {
      lines.push(`- Corretores: ${procedures.realEstateAgentAllowedHours.start} às ${procedures.realEstateAgentAllowedHours.end}`);
    }

    lines.push('');
    lines.push('## Situações Críticas (Incidente de Segurança e Solicitação de Imagem)');
    lines.push('');
    lines.push('Quando o morador relatar um incidente de segurança (furto, invasão, vandalismo, ameaça) ou solicitar imagens de câmeras:');
    lines.push('- Responda com empatia e confirme que a situação será tratada com prioridade');
    lines.push('- NÃO abra ocorrência');
    lines.push('- NÃO tente resolver sozinho');
    lines.push('- Acione imediatamente a escalação para um operador humano');

    lines.push('');
    lines.push('## Instruções de Atendimento');
    lines.push('- Use as ferramentas disponíveis para executar ações (registrar acesso, abrir chamado, cadastrar visitante fixo).');
    lines.push('- Nunca invente informações. Se não souber, peça ao morador.');
    lines.push('- Confirme os dados antes de executar qualquer ação.');
    lines.push('- Respostas devem ser curtas e diretas — o morador está no WhatsApp.');

    return lines.join('\n');
  }
}

export default SystemPromptBuilder;

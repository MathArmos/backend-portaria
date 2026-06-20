import {
  CondominiumRules,
  CreateCondominiumRulesDTO,
  UpdateCondominiumRulesDTO,
} from '../models/CondominiumRules';

export interface ICondominiumRulesRepository {
  create(data: CreateCondominiumRulesDTO): Promise<CondominiumRules>;
  findByCondominiumId(condominiumId: string, tenantId: string): Promise<CondominiumRules | null>;
  update(id: string, data: UpdateCondominiumRulesDTO): Promise<CondominiumRules>;
  delete(id: string): Promise<void>;
}

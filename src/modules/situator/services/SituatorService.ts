import { ICondominiumRulesRepository } from "../../condominium/repositories/ICondominiumRules";
import { SituatorCondominiumProcedures } from "../models/SituatorDTOs";

export const DEFAULT_PROCEDURES: SituatorCondominiumProcedures = {
  requiresVisitorDocument: false,
  requiresProviderDocument: true,
  allowsRemoteAuthorization: true,
  maxSimultaneousVisitors: null,
  customProcedures: null,
  serviceProviderAllowedHours: { start: "08:00", end: "18:00" },
  realEstateAgentAllowedHours: { start: "09:00", end: "17:00" },
};

class SituatorService {

  constructor(
    private readonly rulesRepository: ICondominiumRulesRepository,
  ) {}

  async getCondominiumProcedures(
    _tenantId: string,
    condominiumId: string,
  ): Promise<SituatorCondominiumProcedures> {

    const rules = await this.rulesRepository.findByCondominiumId(condominiumId);

    return {
      requiresVisitorDocument: rules?.requiresVisitorDocument ?? DEFAULT_PROCEDURES.requiresVisitorDocument,
      requiresProviderDocument: rules?.requiresProviderDocument ?? DEFAULT_PROCEDURES.requiresProviderDocument,
      allowsRemoteAuthorization: rules?.allowsRemoteAuthorization ?? DEFAULT_PROCEDURES.allowsRemoteAuthorization,
      maxSimultaneousVisitors: rules?.maxSimultaneousVisitors ?? DEFAULT_PROCEDURES.maxSimultaneousVisitors,
      customProcedures: rules?.customProcedures ?? DEFAULT_PROCEDURES.customProcedures,
      serviceProviderAllowedHours: DEFAULT_PROCEDURES.serviceProviderAllowedHours,
      realEstateAgentAllowedHours: DEFAULT_PROCEDURES.realEstateAgentAllowedHours,
    };
  }
}

export default SituatorService;

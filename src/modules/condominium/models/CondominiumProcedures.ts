export interface SituatorCondominiumProcedures {
  requiresVisitorDocument: boolean;
  requiresProviderDocument: boolean;
  allowsRemoteAuthorization: boolean;
  maxSimultaneousVisitors: number | null;
  customProcedures: string | null;
  serviceProviderAllowedHours: { start: string; end: string } | null;
  realEstateAgentAllowedHours: { start: string; end: string } | null;
}

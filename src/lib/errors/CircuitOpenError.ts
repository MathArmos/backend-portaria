export class CircuitOpenError extends Error {

  constructor(serviceName: string) {

    super(`[CircuitBreaker] ${serviceName} circuit is OPEN — call rejected`);
  }
}

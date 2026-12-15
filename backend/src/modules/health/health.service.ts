export interface HealthStatus {
  readonly status: 'ok'
}

export class HealthService {
  getStatus(): HealthStatus {
    return { status: 'ok' }
  }
}

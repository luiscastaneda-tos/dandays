import type { HealthService, HealthStatus } from './health.service'

export class HealthController {
  constructor(private readonly service: HealthService) {}

  getHealth = (): HealthStatus => this.service.getStatus()
}

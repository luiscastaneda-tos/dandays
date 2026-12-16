import type { BillingService } from './billing.service'
import type {
  AddAddonResult,
  AddonPreviewResult,
  ApplyAddonInput,
  CheckoutResult,
  CreateCheckoutInput,
  CreatePortalInput,
  InvoicesPageResult,
  PortalResult,
  PreviewAddonInput,
} from './billing.types'

export class BillingController {
  constructor(private readonly service: BillingService) {}

  async createCheckout(
    accountId: string,
    email: string | null,
    body: CreateCheckoutInput,
  ): Promise<CheckoutResult> {
    return await this.service.createCheckout(accountId, email, body)
  }

  async createPortal(accountId: string, body: CreatePortalInput): Promise<PortalResult> {
    return await this.service.createPortal(accountId, body)
  }

  async listInvoices(
    accountId: string,
    query: { readonly limit: number; readonly cursor?: string },
  ): Promise<InvoicesPageResult> {
    return await this.service.listInvoices(accountId, query.limit, query.cursor)
  }

  async previewAddon(accountId: string, body: PreviewAddonInput): Promise<AddonPreviewResult> {
    return await this.service.previewAddon(accountId, body)
  }

  async applyAddon(accountId: string, body: ApplyAddonInput): Promise<AddAddonResult> {
    return await this.service.applyAddon(accountId, body)
  }

  async scheduleAddonRemoval(accountId: string, subscriptionAddonId: string): Promise<void> {
    await this.service.scheduleAddonRemoval(accountId, subscriptionAddonId)
  }

  async keepAddon(accountId: string, subscriptionAddonId: string): Promise<void> {
    await this.service.keepAddon(accountId, subscriptionAddonId)
  }
}

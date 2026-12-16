import type { MembershipService } from './membership.service'

export class MembershipController {
  constructor(private readonly service: MembershipService) {}

  getSummary(accountId: string, userId: string) {
    return this.service.getSummary(accountId, userId)
  }

  getCatalog() {
    return this.service.getCatalog()
  }

  listInvitablePersons(accountId: string, userId: string) {
    return this.service.listInvitablePersons(accountId, userId)
  }

  createInvitation(accountId: string, userId: string, personId: string) {
    return this.service.createInvitation(accountId, userId, personId)
  }

  cancelInvitation(accountId: string, invitationId: string) {
    return this.service.cancelInvitation(accountId, invitationId)
  }

  acceptInvitation(accountId: string, userId: string, invitationId: string) {
    return this.service.acceptInvitation(accountId, userId, invitationId)
  }

  declineInvitation(userId: string, invitationId: string) {
    return this.service.declineInvitation(userId, invitationId)
  }

  removeMember(accountId: string, userId: string, targetUserId: string) {
    return this.service.removeMember(accountId, userId, targetUserId)
  }

  leavePlan(accountId: string, userId: string) {
    return this.service.leavePlan(accountId, userId)
  }
}

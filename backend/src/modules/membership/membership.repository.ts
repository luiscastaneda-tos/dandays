import type {
  AcceptInvitationOutcome,
  CancelInvitationOutcome,
  CreateInvitationOutcome,
  DeclineInvitationOutcome,
  LeavePlanOutcome,
  MembershipCatalog,
  RemoveMemberOutcome,
  StoredInvitablePerson,
  StoredMembershipContext,
} from './membership.types'

export interface MembershipRepository {
  getMembershipContext(
    accountId: string,
    viewerUserId: string,
  ): Promise<StoredMembershipContext | null>
  getCatalog(): Promise<MembershipCatalog>
  listInvitablePersons(
    accountId: string,
    viewerUserId: string,
  ): Promise<
    | { readonly status: 'ok'; readonly items: readonly StoredInvitablePerson[] }
    | { readonly status: 'not_owner' }
    | { readonly status: 'feature_not_in_plan' }
  >
  createInvitation(params: {
    readonly accountId: string
    readonly actorUserId: string
    readonly personId: string
  }): Promise<CreateInvitationOutcome>
  cancelInvitation(accountId: string, invitationId: string): Promise<CancelInvitationOutcome>
  acceptInvitation(
    accountId: string,
    viewerUserId: string,
    invitationId: string,
  ): Promise<AcceptInvitationOutcome>
  declineInvitation(viewerUserId: string, invitationId: string): Promise<DeclineInvitationOutcome>
  removeMember(
    ownerAccountId: string,
    ownerUserId: string,
    targetUserId: string,
  ): Promise<RemoveMemberOutcome>
  leavePlan(memberAccountId: string, memberUserId: string): Promise<LeavePlanOutcome>
}

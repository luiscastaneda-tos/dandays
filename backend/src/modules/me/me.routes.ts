import { defineRoute, type RouteDefinition } from '../../shared/http/contract/define-route'
import type { MeController } from './me.controller'
import {
  avatarUploadBodySchema,
  avatarUploadSchema,
  meSchema,
  onboardingBodySchema,
  updateMeBodySchema,
  usernameAvailabilitySchema,
  usernameParamsSchema,
} from './me.schemas'

export function createMeRoutes(controller: MeController): RouteDefinition[] {
  return [
    defineRoute({
      method: 'get',
      path: '/me',
      summary: 'Get the signed-in user',
      description:
        'Read-only. Responds ONBOARDING_REQUIRED (404) until the user completes onboarding with POST /me.',
      tags: ['me'],
      auth: true,
      response: { status: 200, description: 'The signed-in user.', schema: meSchema },
      errors: ['ONBOARDING_REQUIRED'],
      handler: ({ auth }) => controller.getMe(auth.userId, auth.email),
    }),
    defineRoute({
      method: 'post',
      path: '/me',
      summary: 'Complete onboarding',
      description:
        'Creates the user, their personal account (named after the display name) and its subscription to the free plan, in one transaction. The username is trimmed and lowercased before validation.',
      tags: ['me'],
      auth: true,
      request: { body: onboardingBodySchema },
      response: { status: 201, description: 'The new user.', schema: meSchema },
      errors: ['USERNAME_TAKEN', 'ALREADY_ONBOARDED'],
      handler: ({ auth, body }) => controller.completeOnboarding(auth.userId, auth.email, body),
    }),
    defineRoute({
      method: 'patch',
      path: '/me',
      summary: 'Update the signed-in user profile',
      description:
        'Updates displayName, username and/or avatarPath (or null to remove the avatar). Send at least one field.',
      tags: ['me'],
      auth: true,
      request: { body: updateMeBodySchema },
      response: { status: 200, description: 'The updated user.', schema: meSchema },
      errors: ['USERNAME_TAKEN', 'ONBOARDING_REQUIRED'],
      handler: ({ auth, body }) => controller.updateMe(auth.userId, body),
    }),
    defineRoute({
      method: 'get',
      path: '/usernames/:username/availability',
      summary: 'Check whether a username is available',
      tags: ['me'],
      auth: true,
      request: { params: usernameParamsSchema },
      response: {
        status: 200,
        description: 'Whether the username is free and up to 3 suggestions when taken.',
        schema: usernameAvailabilitySchema,
      },
      handler: ({ params }) => controller.getUsernameAvailability(params.username),
    }),
    defineRoute({
      method: 'post',
      path: '/me/avatar-upload',
      summary: 'Get a signed URL to upload an avatar',
      description:
        'Works before onboarding. Upload the image from the browser with the returned URL and token, then send the path as avatarPath. Max 5 MB; JPEG, PNG or WebP.',
      tags: ['me'],
      auth: true,
      request: { body: avatarUploadBodySchema },
      response: {
        status: 200,
        description: 'Where to upload the avatar.',
        schema: avatarUploadSchema,
      },
      handler: ({ auth, body }) => controller.createAvatarUpload(auth.userId, body),
    }),
  ]
}

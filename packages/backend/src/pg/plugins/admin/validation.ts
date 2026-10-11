import { MAX_DISPLAY_NAME_LENGTH, ROLE_NAMES } from '@rblocks/core/auth-actions'
import * as z from 'zod'

import type {
  IdentityProviderConfigInput,
  InvitationInput,
  OauthClientInput,
  OauthClientUpdateInput,
} from '#gql-types.js'

import {
  clientUpdateSchema,
  oauthClientSchema,
} from '#lib/oauth-clients/schema.js'
import { identityProviderSchema } from '#lib/sso/schema.js'
import { localPart } from '#lib/users/local-part.js'

import { parse } from '../validation.js'

export function validateIdentityProviderInput(
  input: IdentityProviderConfigInput,
) {
  return parse(identityProviderSchema, input)
}

export function validateOauthClientInput(input: OauthClientInput) {
  return parse(oauthClientSchema, input)
}

export function validateOauthClientUpdate(input: OauthClientUpdateInput) {
  return parse(clientUpdateSchema, input)
}

const inviteSchema = z
  .object({
    email: z.email().trim().toLowerCase(),
    name: z.string().trim().max(MAX_DISPLAY_NAME_LENGTH).nullish(),
    role: z.enum(ROLE_NAMES).nullish(),
  })
  .transform(({ email, name, role }) => ({
    email,
    name: name || localPart(email),
    role: role ?? 'user',
  }))

export function validateInviteInput(input: InvitationInput) {
  return parse(inviteSchema, input)
}

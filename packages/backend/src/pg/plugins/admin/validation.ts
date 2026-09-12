import { ROLE_NAMES } from '@rblocks/core/auth-actions'
import { ErrorCode } from '@rblocks/core/errors'
import { SafeError } from 'postgraphile/grafast'
import { z } from 'zod'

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

function throwInvalidInput(error: z.ZodError): never {
  throw new SafeError('Invalid input', {
    code: ErrorCode.InvalidInput,
    fieldErrors: error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    })),
  })
}

export function validateIdentityProviderInput(
  input: IdentityProviderConfigInput,
) {
  const parsed = identityProviderSchema.safeParse(input)
  if (!parsed.success) throwInvalidInput(parsed.error)
  return parsed.data
}

export function validateOauthClientInput(input: OauthClientInput) {
  const parsed = oauthClientSchema.safeParse(input)
  if (!parsed.success) throwInvalidInput(parsed.error)
  return parsed.data
}

export function validateOauthClientUpdate(input: OauthClientUpdateInput) {
  const parsed = clientUpdateSchema.safeParse(input)
  if (!parsed.success) throwInvalidInput(parsed.error)
  return parsed.data
}

const inviteSchema = z
  .object({
    email: z.email().trim().toLowerCase(),
    name: z.string().trim().nullish(),
    role: z.enum(ROLE_NAMES).nullish(),
  })
  .transform(({ email, name, role }) => ({
    email,
    name: name || localPart(email),
    role: role ?? 'user',
  }))

export function validateInviteInput(input: InvitationInput) {
  const parsed = inviteSchema.safeParse(input)
  if (!parsed.success) throwInvalidInput(parsed.error)
  return parsed.data
}

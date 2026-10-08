import { MAX_DISPLAY_NAME_LENGTH, ROLE_NAMES } from '@rblocks/core/auth-actions'
import { ErrorCode } from '@rblocks/core/errors'
import { SafeError } from 'postgraphile/grafast'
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

export function invalidInput(fieldErrors: { path: string; message: string }[]) {
  return new SafeError('Invalid input', {
    code: ErrorCode.InvalidInput,
    fieldErrors,
  })
}

function throwInvalidInput(error: z.ZodError): never {
  throw invalidInput(
    error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    })),
  )
}

function parse<S extends z.ZodType>(schema: S, input: unknown) {
  const parsed = schema.safeParse(input)
  if (!parsed.success) throwInvalidInput(parsed.error)
  return parsed.data
}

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

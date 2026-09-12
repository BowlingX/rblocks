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
import { roleMappingSchema } from '#lib/sso/config.js'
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

const identityProviderSchema = z.object({
  providerId: z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]{1,62}$/u)
    .refine(
      (value) => value !== 'credential',
      'This provider id is reserved for password accounts',
    ),
  displayName: z.string().trim().min(1).max(80),
  issuer: z.url({ protocol: /^https?$/u }),
  clientId: z.string().trim().min(1),
  clientSecret: z.string().min(1).nullish(),
  discoveryEndpoint: z.url().nullish(),
  scopes: z.array(z.string().trim().min(1)).nullish(),
  pkce: z.boolean().nullish(),
  allowedDomains: z
    .array(z.string().trim().toLowerCase().pipe(z.hostname()))
    .nullish(),
  roleMapping: roleMappingSchema.nullish(),
  enabled: z.boolean().nullish(),
})

export type ValidIdentityProviderInput = z.infer<typeof identityProviderSchema>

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

import { validateRedirectUris } from '@rblocks/core/auth-actions'
import { ErrorCode } from '@rblocks/core/errors'
import { SafeError } from 'postgraphile/grafast'
import { z } from 'zod'

import type {
  IdentityProviderConfigInput,
  InvitationInput,
  OauthClientInput,
  OauthClientUpdateInput,
} from '#gql-types.js'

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

const DOMAIN_RE =
  /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/u

const identityProviderSchema = z.object({
  providerId: z.string().regex(/^[a-z0-9][a-z0-9-]{1,62}$/u),
  displayName: z.string().trim().min(1).max(80),
  issuer: z.url({ protocol: /^https?$/u }),
  clientId: z.string().trim().min(1),
  clientSecret: z.string().min(1).nullish(),
  discoveryEndpoint: z.url().nullish(),
  scopes: z.array(z.string().trim().min(1)).nullish(),
  pkce: z.boolean().nullish(),
  allowedDomains: z
    .array(z.string().trim().toLowerCase().regex(DOMAIN_RE))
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

const clientBase = {
  clientId: z
    .string()
    .trim()
    .regex(/^[a-z0-9][a-z0-9._-]{1,62}$/u)
    .nullish(),
  name: z.string().trim().min(1).max(80).nullish(),
  scopes: z.array(z.string().trim().min(1)).nullish(),
}

const appClientSchema = z
  .object({
    ...clientBase,
    kind: z.literal('app'),
    applicationType: z.enum(['web', 'native']).nullish(),
    confidential: z.boolean().nullish(),
    skipConsent: z.boolean().nullish(),
    redirectUris: z.array(z.string().trim().min(1)).min(1),
  })
  .superRefine((input, ctx) => {
    try {
      validateRedirectUris(input.redirectUris, input.applicationType ?? 'web')
    } catch (error) {
      ctx.addIssue({
        code: 'custom',
        path: ['redirectUris'],
        message:
          error instanceof Error ? error.message : 'Invalid redirect URI',
      })
    }
  })

const machineClientSchema = z.object({
  ...clientBase,
  kind: z.literal('machine'),
})

const oauthClientSchema = z.discriminatedUnion('kind', [
  machineClientSchema,
  appClientSchema,
])

export type ValidOauthClientInput = z.infer<typeof oauthClientSchema>

export function validateOauthClientInput(input: OauthClientInput) {
  const parsed = oauthClientSchema.safeParse(input)
  if (!parsed.success) throwInvalidInput(parsed.error)
  return parsed.data
}

const clientUpdateSchema = z.object({
  name: z.string().trim().min(1).max(80).nullish(),
  scopes: z.array(z.string().trim().min(1)).nullish(),
  redirectUris: z.array(z.string().trim().min(1)).nullish(),
  skipConsent: z.boolean().nullish(),
})

export function validateOauthClientUpdate(input: OauthClientUpdateInput) {
  const parsed = clientUpdateSchema.safeParse(input)
  if (!parsed.success) throwInvalidInput(parsed.error)
  return parsed.data
}

const inviteSchema = z.object({
  email: z.email().trim().toLowerCase(),
  name: z.string().trim().nullish(),
})

export function validateInviteInput(input: InvitationInput) {
  const parsed = inviteSchema.safeParse(input)
  if (!parsed.success) throwInvalidInput(parsed.error)
  const { email, name } = parsed.data
  return { email, name: name || localPart(email), role: input.role ?? 'user' }
}

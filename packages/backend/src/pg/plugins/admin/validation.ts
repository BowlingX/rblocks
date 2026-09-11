import { ErrorCode } from '@rblocks/core/errors'
import { SafeError } from 'postgraphile/grafast'
import { z } from 'zod'

import type {
  IdentityProviderConfigInput,
  InvitationInput,
  MachineClientInput,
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

const machineClientSchema = z.object({
  clientId: z
    .string()
    .trim()
    .regex(/^[a-z0-9][a-z0-9._-]{1,62}$/u)
    .nullish(),
  name: z.string().trim().min(1).max(80).nullish(),
  scopes: z.array(z.string().trim().min(1)).nullish(),
})

export function validateMachineClientInput(input: MachineClientInput) {
  const parsed = machineClientSchema.safeParse(input)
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

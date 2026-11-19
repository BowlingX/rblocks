import { validateRedirectUris } from '@rblocks/core/auth-actions'
import * as z from 'zod'

import { SESSION_HANDOFF_REFUSAL } from './errors.js'

/** 1.7 stamps nothing that separates a provisioned client from a self-registered one. */
export const PROVISIONED_METADATA = { provisioned: true } as const

/** An enabled native app client an admin let trade its access tokens for web view sessions. */
export const sessionHandoffClient = z.object({
  applicationType: z.literal('native'),
  disabled: z.literal(false).nullish(),
  metadata: z.object({
    provisioned: z.literal(true),
    sessionHandoff: z.literal(true),
  }),
})

/** Lower case, so a client id cannot differ from its service identity's email only by case. */
export const CLIENT_ID_PATTERN = /^[a-z0-9][a-z0-9._-]{1,62}$/u

const clientBase = {
  clientId: z.string().trim().regex(CLIENT_ID_PATTERN).nullish(),
  name: z.string().trim().min(1).max(80).nullish(),
  scopes: z.array(z.string().trim().min(1)).nullish(),
}

const noKeys = z
  .null({ error: 'Only machine clients sign with keys' })
  .optional()

const appClientSchema = z
  .object({
    ...clientBase,
    kind: z.literal('app'),
    applicationType: z.enum(['web', 'native']).nullish(),
    confidential: z.boolean().nullish(),
    skipConsent: z.boolean().nullish(),
    sessionHandoff: z.boolean().nullish(),
    redirectUris: z.array(z.string().trim().min(1)).min(1),
    jwks: noKeys,
    jwksUri: noKeys,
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

const clientKeyFields = {
  jwks: z.unknown().nullish(),
  jwksUri: z.string().trim().min(1).nullish(),
}

const machineClientSchema = z.object({
  ...clientBase,
  ...clientKeyFields,
  kind: z.literal('machine'),
  sessionHandoff: z.null({ error: SESSION_HANDOFF_REFUSAL }).optional(),
})

export const oauthClientSchema = z.discriminatedUnion('kind', [
  machineClientSchema,
  appClientSchema,
])

export const clientUpdateSchema = z.object({
  name: z.string().trim().min(1).max(80).nullish(),
  scopes: z.array(z.string().trim().min(1)).nullish(),
  redirectUris: z.array(z.string().trim().min(1)).nullish(),
  skipConsent: z.boolean().nullish(),
  sessionHandoff: z.boolean().nullish(),
  ...clientKeyFields,
})

export type OauthClientSpec = z.infer<typeof oauthClientSchema>
export type MachineClientSpec = z.infer<typeof machineClientSchema>
export type AppClientSpec = z.infer<typeof appClientSchema>
export type OauthClientUpdate = z.infer<typeof clientUpdateSchema>

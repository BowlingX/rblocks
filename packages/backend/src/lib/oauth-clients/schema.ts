import { validateRedirectUris } from '@rblocks/core/auth-actions'
import { z } from 'zod'

const clientBase = {
  clientId: z
    .string()
    .trim()
    .regex(/^[a-z0-9][a-z0-9._-]{1,62}$/u)
    .nullish(),
  name: z.string().trim().min(1).max(80).nullish(),
  scopes: z.array(z.string().trim().min(1)).nullish(),
}

export const appClientSchema = z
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

export const machineClientSchema = z.object({
  ...clientBase,
  kind: z.literal('machine'),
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
})

export type OauthClientSpec = z.infer<typeof oauthClientSchema>
export type MachineClientSpec = z.infer<typeof machineClientSchema>
export type AppClientSpec = z.infer<typeof appClientSchema>
export type OauthClientUpdate = z.infer<typeof clientUpdateSchema>

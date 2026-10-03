import * as z from 'zod'

import { roleMappingSchema } from './config.js'

export const identityProviderSchema = z.object({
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

export type IdentityProviderSpec = z.infer<typeof identityProviderSchema>

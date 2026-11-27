import * as z from 'zod'

import { viewportPresetSchema } from './canvas.js'
import { languageTagSchema } from './primitives.js'
import { described, named } from './registry.js'
import { capabilitiesSchema, protocolVersionSchema } from './version.js'

const versionText = z.string().min(1)

export const discoveryDocumentSchema = named(
  'DiscoveryDocument',
  z.strictObject({
    versions: described(
      z.strictObject({ core: versionText, nativeBridge: versionText }),
      'The package versions the site runs.',
    ),
    protocol: described(
      z.strictObject({
        min: protocolVersionSchema,
        max: protocolVersionSchema,
      }),
      'The protocol versions the native page speaks.',
    ),
    capabilities: capabilitiesSchema,
    native: z.strictObject({
      url: described(z.url(), 'The native page, /rblocks/native on the site.'),
      presets: z.array(viewportPresetSchema),
      locales: described(
        z.array(languageTagSchema).min(1),
        'The languages the native page renders.',
      ),
    }),
    backend: z.strictObject({
      graphqlUrl: z.url(),
      collaborationUrl: z.url(),
      assetProxyBase: z.string().min(1),
      avatarBase: z.string().min(1),
    }),
    auth: z.strictObject({
      issuer: described(
        z.url(),
        'The OAuth issuer; its RFC 8414 metadata must name it exactly.',
      ),
      resource: described(
        z.string().min(1),
        'The audience to request tokens for.',
      ),
      clientId: z.string().min(1),
      redirectUri: described(
        z.string().min(1),
        'Where the app receives its authorization code; the first redirect URI the client registered.',
      ),
      scopes: z.array(z.string().min(1)),
    }),
    schemaRevision: described(
      z.string().min(1).optional(),
      "The site's revision as site.describe reports it; a native page of an older revision reloads. Read without the HTTP cache.",
    ),
  }),
  'What a site serves at /.well-known/rblocks, read by the native app before it signs in.',
)

export type DiscoveryDocument = z.infer<typeof discoveryDocumentSchema>

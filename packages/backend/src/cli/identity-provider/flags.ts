import {
  definedOnly,
  exclusiveFlagsError,
  missingFlagsError,
  parseCliArgs,
  parseSwitch,
  readStdin,
  splitList,
  usageError,
} from '@rblocks/cli-kit'
import * as z from 'zod'

import type { IdentityProvider } from '#lib/sso/identity-providers.js'

import { identityProviderSchema } from '#lib/sso/schema.js'

const PROVIDER_OPTIONS = {
  'provider-id': { type: 'string' },
  'display-name': { type: 'string' },
  issuer: { type: 'string' },
  'client-id': { type: 'string' },
  'client-secret': { type: 'string' },
  'client-secret-stdin': { type: 'boolean' },
  'discovery-endpoint': { type: 'string' },
  scopes: { type: 'string' },
  pkce: { type: 'string' },
  'allowed-domain': { type: 'string', multiple: true },
  'role-mapping': { type: 'string' },
  enabled: { type: 'string' },
  replace: { type: 'boolean' },
  json: { type: 'boolean' },
} as const

export const PROVIDER_HELP_OPTIONS: readonly (readonly [string, string])[] = [
  ['--provider-id <id>', 'Slug used in the callback URL (required)'],
  [
    '--display-name <name>',
    'Label on the sign-in button (default: the provider id)',
  ],
  ['--issuer <url>', 'OpenID issuer URL'],
  ['--client-id <id>', 'OAuth client id registered at the provider'],
  [
    '--client-secret <value>',
    'Client secret as an argument; prefer --client-secret-stdin',
  ],
  ['--client-secret-stdin', 'Read the client secret from stdin'],
  [
    '--discovery-endpoint <url>',
    'Discovery document URL (default: derived from the issuer)',
  ],
  [
    '--scopes <scopes>',
    'Comma-separated scopes (default: openid,email,profile)',
  ],
  ['--pkce <on|off>', 'Use PKCE for the authorization code flow (default: on)'],
  [
    '--allowed-domain <domain>',
    'Email domain accepted from this provider, repeatable; an empty value accepts any',
  ],
  [
    '--role-mapping <json>',
    'Claim-to-role mapping, e.g. {"claim":"groups","map":{"admins":"admin"}}; empty clears it',
  ],
  [
    '--enabled <on|off>',
    'Whether the provider is offered on the sign-in screen',
  ],
  ['--json', 'Print the stored provider as JSON'],
]

/** An empty value clears the stored mapping. */
function parseRoleMapping(raw: string | undefined) {
  if (raw === undefined) return
  if (raw === '') return null
  try {
    return JSON.parse(raw) as unknown
  } catch {
    throw usageError(new Error('--role-mapping expects a JSON object'))
  }
}

export function parseProviderArgs(argv: string[]) {
  const { values } = parseCliArgs({ args: argv, options: PROVIDER_OPTIONS })
  if (values['client-secret'] !== undefined && values['client-secret-stdin']) {
    throw exclusiveFlagsError(['--client-secret', '--client-secret-stdin'])
  }
  if (!values['provider-id']) throw missingFlagsError(['--provider-id'])
  return {
    providerId: values['provider-id'],
    displayName: values['display-name'],
    issuer: values.issuer,
    clientId: values['client-id'],
    clientSecret: values['client-secret-stdin']
      ? readStdin()
      : values['client-secret'],
    discoveryEndpoint: values['discovery-endpoint'],
    scopes: values.scopes === undefined ? undefined : splitList(values.scopes),
    pkce: parseSwitch('pkce', values.pkce),
    allowedDomains: values['allowed-domain']?.filter(Boolean),
    roleMapping: parseRoleMapping(values['role-mapping']),
    enabled: parseSwitch('enabled', values.enabled),
    replace: values.replace === true,
    json: values.json === true,
  }
}

export type ProviderFlags = ReturnType<typeof parseProviderArgs>

/** Undefined means "not named on the command line", so it must not overwrite a stored value. */
/** Flags win and the stored provider fills the rest, so an update changes only what it names. */
export function providerSpec(
  flags: ProviderFlags,
  stored: IdentityProvider | null,
) {
  const merged = { ...stored, ...definedOnly(flags) }
  // A stored discovery endpoint was derived from the stored issuer, so a new issuer must be discovered afresh.
  if (
    merged.issuer !== stored?.issuer &&
    flags.discoveryEndpoint === undefined
  ) {
    merged.discoveryEndpoint = null
  }
  if (!merged.issuer || !merged.clientId) {
    throw missingFlagsError([
      ...(merged.issuer ? [] : ['--issuer']),
      ...(merged.clientId ? [] : ['--client-id']),
    ])
  }
  const parsed = identityProviderSchema.safeParse({
    ...merged,
    displayName: merged.displayName ?? merged.providerId,
  })
  if (!parsed.success) {
    throw usageError(new Error(z.prettifyError(parsed.error)))
  }
  return parsed.data
}

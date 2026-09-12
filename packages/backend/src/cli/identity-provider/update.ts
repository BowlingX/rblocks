import { formatRows } from '@rblocks/cli-kit'

import { PROG } from '../lib/prog.js'
import { PROVIDER_HELP_OPTIONS } from './flags.js'
import { runWrite } from './write.js'

export const help = `Usage: ${PROG} identity-provider update [options]

Change a registered provider. Only the values you name change; an omitted
client secret keeps the stored one, and an unchanged issuer keeps the endpoints
already discovered for it.

Options:
${formatRows(PROVIDER_HELP_OPTIONS).join('\n')}

Examples:
  ${PROG} identity-provider update --provider-id google --allowed-domain example.com
  ${PROG} identity-provider update --provider-id okta --client-secret-stdin
`

export function run(argv: string[]) {
  return runWrite(argv, 'update')
}

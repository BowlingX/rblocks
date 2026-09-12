import { formatRows } from '@rblocks/cli-kit'

import { PROG } from '../lib/prog.js'
import { PROVIDER_HELP_OPTIONS } from './flags.js'
import { runWrite } from './write.js'

export const help = `Usage: ${PROG} identity-provider create [options]

Register an OpenID Connect provider people can sign in with. The issuer's
discovery document is read once and stored, so a provider on a private network
must be listed in TRUSTED_ORIGINS.
Fails with exit code 3 if the provider id is taken, unless --replace is given.

Options:
${formatRows([...PROVIDER_HELP_OPTIONS, ['--replace', 'Update the provider instead of failing when the id exists']]).join('\n')}

The callback URL to register at the provider is printed on stdout.

Examples:
  ${PROG} identity-provider create --provider-id google --display-name Google \\
    --issuer https://accounts.google.com --client-id <id> --client-secret-stdin
`

export function run(argv: string[]) {
  return runWrite(argv, 'create')
}

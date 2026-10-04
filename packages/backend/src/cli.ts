import 'zod/compile'
import { emit, reportError } from '@rblocks/cli-kit'

import { dispatch } from '#cli/lib/dispatch.js'
import { rootSpec } from '#cli/registry.js'
import { RBLOCKS_VERSION } from '#version.js'

const PROG = process.env['RBLOCKS_CLI_NAME'] ?? 'cli'
const argv = process.argv.slice(2)

if (argv[0] === '--version' || argv[0] === '-V') {
  emit(RBLOCKS_VERSION)
  process.exit(0)
}

try {
  await dispatch(rootSpec, argv, PROG)
} catch (error) {
  process.exit(reportError(error, `${PROG} --help`))
}

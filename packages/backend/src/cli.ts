import 'zod/compile'
import { emit, reportError } from '@rblocks/cli-kit'

import { dispatch } from '#cli/lib/dispatch.js'
import { PROG } from '#cli/lib/prog.js'
import { rootSpec } from '#cli/registry.js'
import { RBLOCKS_VERSION } from '#version.js'

const argv = process.argv.slice(2)

if (argv[0] === '--version' || argv[0] === '-V') {
  emit(RBLOCKS_VERSION)
  process.exit(0)
}

try {
  await dispatch(rootSpec, argv)
} catch (error) {
  process.exit(reportError(error, `${PROG} --help`))
}

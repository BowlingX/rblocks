import 'zod/compile'
import { emit, reportError, writeStatusTo } from '@rblocks/cli-kit'
import { logger } from '@rblocks/core/logger'

import { dispatch } from '#cli/lib/dispatch.js'
import { rootSpec } from '#cli/registry.js'
import { telemetryConfig } from '#observability/env.js'

const PROG = process.env['RBLOCKS_CLI_NAME'] ?? 'cli'

if (telemetryConfig.LOG_FORMAT === 'json') writeStatusTo(logger)

async function main(argv: string[]) {
  if (argv[0] === '--version' || argv[0] === '-V') {
    emit(telemetryConfig.RBLOCKS_VERSION)
    return
  }

  await dispatch(rootSpec, argv, PROG)
}

try {
  await main(process.argv.slice(2))
} catch (error) {
  process.exitCode = reportError(error, `${PROG} --help`)
}

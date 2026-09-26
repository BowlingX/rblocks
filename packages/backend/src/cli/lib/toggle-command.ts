import type { Pool } from 'pg'

import { missingFlagsError, parseCliArgs, status } from '@rblocks/cli-kit'

import { withAuthPool } from './db.js'
import { PROG } from './prog.js'

type SetEnabled = (pool: Pool, id: string, enabled: boolean) => Promise<boolean>

export interface ToggleTarget {
  group: string
  idFlag: string
  /** As it reads mid-sentence, e.g. `identity provider`. */
  entity: string
  describe: (enabled: boolean) => string
  /** Deferred, so `--help` never loads the database layer. */
  load: () => Promise<SetEnabled>
}

function capitalize(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** `enable` and `disable` differ only in the value they write. */
export function toggleCommand(target: ToggleTarget, enabled: boolean) {
  const verb = enabled ? 'enable' : 'disable'
  const help = `Usage: ${PROG} ${target.group} ${verb} --${target.idFlag} <id>

${target.describe(enabled)}

Requires the full backend environment (database configuration).
`

  async function run(argv: string[]) {
    const { values } = parseCliArgs({
      args: argv,
      options: { [target.idFlag]: { type: 'string' } },
    })
    const id = values[target.idFlag]
    if (typeof id !== 'string' || !id) {
      throw missingFlagsError([`--${target.idFlag}`])
    }
    const setEnabled = await target.load()

    await withAuthPool(async (pool) => {
      if (!(await setEnabled(pool, id, enabled))) {
        throw new Error(`No ${target.entity} with id "${id}"`)
      }
      status(`${capitalize(target.entity)} ${id} is now ${verb}d`)
    })
  }

  return { help, run }
}

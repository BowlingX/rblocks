import type { Pool } from 'pg'

import {
  emit,
  emitJson,
  formatRows,
  parseCliArgs,
  status,
} from '@rblocks/cli-kit'

import { withAuthPool } from './db.js'

interface ListTarget<T> {
  description: string
  empty: string
  /** Deferred, so `--help` never loads the database layer. */
  load: () => Promise<(pool: Pool) => Promise<T[]>>
  row: (item: T) => string[]
}

/** `list` commands differ only in what they read and how a row prints. */
export function listCommand<T>(target: ListTarget<T>) {
  const help = (cmd: string) => `Usage: ${cmd} [--json]

${target.description}

Requires the full backend environment (database configuration).
`

  async function run(argv: string[]) {
    const { values } = parseCliArgs({
      args: argv,
      options: { json: { type: 'boolean' } },
    })
    const list = await target.load()

    await withAuthPool(async (pool) => {
      const items = await list(pool)
      if (values.json) {
        emitJson(items)
        return
      }
      if (items.length === 0) {
        status(target.empty)
        return
      }
      emit(formatRows(items.map((item) => target.row(item))).join('\n'))
    })
  }

  return { help, run }
}

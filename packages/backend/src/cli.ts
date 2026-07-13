import { parseArgs } from 'node:util'

import { migrate } from './cli/migrate.js'

const commands: Record<string, () => Promise<void>> = {
  migrate,
}

const { positionals } = parseArgs({
  args: process.argv.slice(2),
  allowPositionals: true,
  strict: false,
})

const [commandName] = positionals
const command = commandName ? commands[commandName] : undefined

if (!command) {
  console.error(
    `Usage: cli <command>\nAvailable commands: ${Object.keys(commands).join(', ')}`,
  )
  process.exit(1)
}

await command()

import { rootSpec } from '#cli/registry.js'

import { walkRegistry } from './walk-registry.js'

const commands = await walkRegistry(rootSpec, 'rblocks')
console.log(commands.map((command) => command.path).join('\n'))

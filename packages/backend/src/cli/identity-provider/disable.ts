import { toggleCommand } from '../lib/toggle-command.js'
import { providerToggle } from './toggle.js'

export const { help, run } = toggleCommand(providerToggle, false)

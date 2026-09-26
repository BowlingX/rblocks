import { toggleCommand } from '../lib/toggle-command.js'
import { clientToggle } from './toggle.js'

export const { help, run } = toggleCommand(clientToggle, false)

import { createGroup } from '../lib/dispatch.js'
import { PROG } from '../lib/prog.js'

export const { spec, help, run } = createGroup({
  path: `${PROG} oauth-client`,
  commands: {
    create: {
      description: 'Create a machine or app OAuth client (secret shown once)',
      load: () => import('./create.js'),
    },
  },
})

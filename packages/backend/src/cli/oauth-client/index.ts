import { createGroup } from '../lib/dispatch.js'
import { PROG } from '../lib/prog.js'

export const { spec, help, run } = createGroup({
  path: `${PROG} oauth-client`,
  commands: {
    create: {
      description: 'Create a machine or app OAuth client (secret shown once)',
      load: () => import('./create.js'),
    },
    update: {
      description: 'Change a client without touching its secret',
      load: () => import('./update.js'),
    },
    list: {
      description: 'List the OAuth clients',
      load: () => import('./list.js'),
    },
    enable: {
      description: 'Let a client obtain tokens again',
      load: () => import('./enable.js'),
    },
    disable: {
      description: 'Refuse tokens for a client and revoke the ones it holds',
      load: () => import('./disable.js'),
    },
    'rotate-secret': {
      description: 'Issue a new secret for a client (shown once)',
      load: () => import('./rotate-secret.js'),
    },
  },
})

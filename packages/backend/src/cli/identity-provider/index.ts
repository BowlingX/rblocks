import { createGroup } from '../lib/dispatch.js'
import { PROG } from '../lib/prog.js'

export const { spec, help, run } = createGroup({
  path: `${PROG} identity-provider`,
  commands: {
    create: {
      description: 'Register an OpenID Connect provider for sign-in',
      load: () => import('./create.js'),
    },
    update: {
      description: 'Change a registered provider',
      load: () => import('./update.js'),
    },
    list: {
      description: 'List the registered providers',
      load: () => import('./list.js'),
    },
    enable: {
      description: 'Offer a provider on the sign-in screen',
      load: () => import('./enable.js'),
    },
    disable: {
      description: 'Hide a provider from the sign-in screen',
      load: () => import('./disable.js'),
    },
  },
})

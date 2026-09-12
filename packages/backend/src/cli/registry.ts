import type { GroupSpec } from './lib/dispatch.js'

import { PROG } from './lib/prog.js'

export const rootSpec: GroupSpec = {
  path: PROG,
  commands: {
    migrate: {
      description:
        'Apply committed database migrations (--current also applies migrations/current)',
      load: () => import('./migrate.js'),
    },
    user: {
      description: 'Manage users and their roles',
      load: () => import('./user/index.js'),
    },
    'oauth-client': {
      description: 'Manage OAuth clients',
      load: () => import('./oauth-client/index.js'),
    },
    'identity-provider': {
      description: 'Manage the identity providers people sign in with',
      load: () => import('./identity-provider/index.js'),
    },
    'auth-settings': {
      description: 'Show or change login settings (password sign-in on|off)',
      load: () => import('./auth-settings.js'),
    },
    'reset-jwks': {
      description:
        'Delete the JWT signing keys (run after changing BETTER_AUTH_SECRET)',
      load: () => import('./reset-jwks.js'),
    },
  },
  aliases: {
    'create-user': 'user create',
    'create-oauth-client': 'oauth-client create',
    'set-role': 'user set-role',
  },
  options: [['--version, -V', 'Print the running version']],
}

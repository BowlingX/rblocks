import { createGroup } from '../lib/dispatch.js'

export const { spec, help, run } = createGroup({
  commands: {
    create: {
      description: 'Create a verified user with role and password',
      load: () => import('./create.js'),
    },
    'set-role': {
      description: 'Change the role of an existing user (recovery path)',
      load: () => import('./set-role.js'),
    },
  },
})

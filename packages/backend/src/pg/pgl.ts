import { postgraphile } from 'postgraphile'

import { auth } from '../lib/auth.js'
import { createPreset } from './graphile-config.js'
import { authPool, pool } from './pool.js'
import { releasePgl } from './release.js'

export const pgl = postgraphile(createPreset(pool, auth, authPool))

export function releaseDatabase() {
  return releasePgl(pgl, [pool, authPool])
}

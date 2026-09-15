import type { PostGraphileInstance } from 'postgraphile'

import { postgraphile } from 'postgraphile'

import type { AppAuthInstance } from '../lib/auth.js'

import { createPreset } from './graphile-config.js'
import { authPool, pool } from './pool.js'
import { releasePgl } from './release.js'

export function createPgl(auth: AppAuthInstance) {
  return postgraphile(createPreset(pool, auth, authPool))
}

export function releaseDatabase(pgl: PostGraphileInstance) {
  return releasePgl(pgl, [pool, authPool])
}

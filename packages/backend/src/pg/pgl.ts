import { postgraphile } from 'postgraphile'

import { preset } from './graphile-config.js'
import { authPool, pool } from './pool.js'

export const pgl = postgraphile(preset)

export async function releaseDatabase() {
  await pgl.release()
  await Promise.all([pool.end(), authPool.end()])
}

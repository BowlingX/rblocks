import { createAuth } from '../lib/auth.js'
import { authPool } from '../pg/pool.js'

export const auth = createAuth(authPool)

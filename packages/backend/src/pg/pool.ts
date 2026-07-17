import { Pool } from 'pg'

import { config } from '../config.js'

export const pool = new Pool({
  connectionString: config.DATABASE_URL,
  max: config.PG_POOL_MAX,
})

export const authPool = new Pool({
  connectionString: config.DATABASE_URL,
  options: '-c search_path=app_auth',
  max: config.PG_AUTH_POOL_MAX,
})

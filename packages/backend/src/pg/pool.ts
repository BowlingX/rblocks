import { Pool } from 'pg'

import { config } from '../config.js'

export const pool = new Pool({
  connectionString: config.DATABASE_URL,
})

export const authPool = new Pool({
  connectionString: config.DATABASE_URL,
  options: '-c search_path=app_auth',
})

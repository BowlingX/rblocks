import { Pool } from 'pg'

export const pool = new Pool({
  connectionString: process.env['DATABASE_URL'],
})

export const authPool = new Pool({
  connectionString: process.env['DATABASE_URL'],
  options: '-c search_path=app_auth',
})

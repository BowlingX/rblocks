import { makePgAdaptorWithPgClient } from 'postgraphile/adaptors/pg'

import { pool } from './pool.js'

export const withAppPgClient = makePgAdaptorWithPgClient(pool)

import type { makePgAdaptorWithPgClient } from 'postgraphile/adaptors/pg'

export type WithAppPgClient = ReturnType<typeof makePgAdaptorWithPgClient>

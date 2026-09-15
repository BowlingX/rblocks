import { purgeExpiredRows } from '../purge-expired.js'

// Anyone may register a private_key_jwt client, and better-auth writes one
// replay row per assertion without ever pruning them.
export const purgeExpiredClientAssertions = purgeExpiredRows(
  'purgeExpiredClientAssertions',
  'oauthClientAssertion',
  'assertion',
)

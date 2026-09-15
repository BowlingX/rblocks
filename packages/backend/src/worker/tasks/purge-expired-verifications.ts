import { purgeExpiredRows } from '../purge-expired.js'

// better-auth sweeps these on every findVerificationValue; this catches what
// abandoned ceremonies leave behind when nobody takes that path.
export const purgeExpiredVerifications = purgeExpiredRows(
  'purgeExpiredVerifications',
  'verification',
  'verification',
)

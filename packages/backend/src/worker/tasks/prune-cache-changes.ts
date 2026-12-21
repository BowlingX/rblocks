import { purgeRetainedRows } from '../purge-expired.js'

const CACHE_CHANGE_RETENTION_DAYS = 1

export const pruneCacheChanges = purgeRetainedRows(
  'pruneCacheChanges',
  `select app_private.prune_cache_changes($1) as purged`,
  CACHE_CHANGE_RETENTION_DAYS,
  'cache change',
)

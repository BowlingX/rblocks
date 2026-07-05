import type { Task } from 'graphile-worker'

import { getStorage } from '#lib/storage/index.js'

export const deleteAssetObjects: Task<'deleteAssetObjects'> = async ({
  keys,
}) => {
  if (keys.length === 0) return
  await getStorage().deleteObjects(keys)
}

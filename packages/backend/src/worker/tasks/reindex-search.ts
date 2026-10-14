import type { JobHelpers, Task } from 'graphile-worker'

const BATCH_SIZE = 200
const DOCUMENTS_BATCH =
  'select app_private.reindex_documents_batch($1, $2) as last'
const COLLECTION_BATCH =
  'select app_private.reindex_collection_batch($3, $1, $2) as last'

async function reindexInBatches(
  helpers: JobHelpers,
  batch: string,
  params: readonly unknown[],
) {
  const reindexAfter = async (after: string | null) => {
    const { rows } = await helpers.query<{ last: string | null }>(batch, [
      after,
      BATCH_SIZE,
      ...params,
    ])
    return rows[0]?.last ?? null
  }
  let batches = 1
  for (let after = await reindexAfter(null); after; batches += 1) {
    // oxlint-disable-next-line no-await-in-loop
    after = await reindexAfter(after)
  }
  return batches
}

export const reindexSearch: Task<'reindexSearch'> = async (
  { collectionId },
  helpers,
) => {
  if (!collectionId) {
    const batches = await reindexInBatches(helpers, DOCUMENTS_BATCH, [])
    await helpers.query('select app_private.finish_document_reindex()')
    helpers.logger.info(`reindexSearch: documents done in ${batches} batches`)
    return
  }
  const batches = await reindexInBatches(helpers, COLLECTION_BATCH, [
    collectionId,
  ])
  await helpers.query('select app_private.finish_collection_reindex($1)', [
    collectionId,
  ])
  helpers.logger.info(
    `reindexSearch: collection ${collectionId} done in ${batches} batches`,
  )
}

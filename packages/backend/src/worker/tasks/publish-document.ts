import type { Task } from 'graphile-worker'

import { serializeFromBinary } from '#lib/serialize.js'
import { withTransaction } from '#lib/transaction.js'

export const publishDocument: Task<'publishDocument'> = async (
  payload,
  helpers,
) => {
  const { publishHistoryId, documentId } = payload

  helpers.logger.info(
    `Publishing document ${documentId} (history: ${publishHistoryId})`,
  )

  await helpers.query(
    `update app_public.document_publish_history
     set status = 'processing'
     where id = $1`,
    [publishHistoryId],
  )
  const { rows } = await helpers.query(
    `select data from app_public.document_publish_history where id = $1`,
    [publishHistoryId],
  )

  const binary = rows[0]?.['data'] as Buffer

  if (!binary) {
    helpers.logger.info('No document data found in publish history')
    return
  }

  try {
    await withTransaction(helpers, async (client) => {
      const { staticDoc, symbolRefs } = serializeFromBinary(binary)
      const publishedData = JSON.stringify(staticDoc)

      await client.query(
        `delete from app_public.document_link where document_id = $1`,
        [documentId],
      )

      if (symbolRefs.length > 0) {
        const values = symbolRefs.map((_, i) => `($1, $${i + 2})`).join(', ')
        await client.query(
          `insert into app_public.document_link (document_id, linked_id)
           values ${values}
           on conflict do nothing`,
          [documentId, ...symbolRefs],
        )
      }

      await client.query(
        `update app_public.document_publish_history
         set status = 'done', published_data = $1::jsonb
         where id = $2`,
        [publishedData, publishHistoryId],
      )

      await client.query(
        `update app_public.document
         set published_data = $1::jsonb, published_at = now(), status = 'published'
         where id = $2`,
        [publishedData, documentId],
      )
    })

    helpers.logger.info(`Published document ${documentId} successfully`)
  } catch (e) {
    const errorMessage = e instanceof Error ? e.message : 'Unknown error'

    helpers.logger.error(
      `Failed to publish document ${documentId}: ${errorMessage}`,
    )

    await helpers.query(
      `update app_public.document_publish_history
       set status = 'error', error_reason = $1
       where id = $2`,
      [errorMessage, publishHistoryId],
    )

    await helpers.query(
      `update app_public.document
       set status = 'error'
       where id = $1`,
      [documentId],
    )

    throw e
  }
}

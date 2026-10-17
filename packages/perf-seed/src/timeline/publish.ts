import { pool } from '@rblocks/backend/pg/pool'
import { drainJobs } from '@rblocks/backend/worker/run'
import { chunk } from 'es-toolkit'

import type { Api } from '#api.js'
import type { SeedActor } from '#db.js'

import { graphql } from '#gql/gql.js'

/** Publishes stay below this many content operations, as an editor's would. */
const CONTENT_OPS_PER_PUBLISH = 1000
const ITEMS_PER_PUBLISH = 5000

const CurrentDraft = graphql(`
  mutation SeedCurrentDraftPublish {
    currentDraftPublish(input: {}) {
      result {
        rowId
      }
    }
  }
`)

const SubmitPublish = graphql(`
  mutation SeedSubmitPublish($input: SubmitPublishInput!) {
    submitPublish(input: $input) {
      result {
        rowId
      }
    }
  }
`)

interface PendingOp {
  id: string
  tree: string
  content: boolean
}

async function assertApplied(publishId: string) {
  const { rows } = await pool.query<{ status: string; failed: number }>(
    `select p.status, count(o.*) filter (where o.status = 'failed')::int as failed
     from app_public.publish p
     left join app_public.publish_operation o on o.publish_id = p.id
     where p.id = $1 group by p.status`,
    [publishId],
  )
  const [result] = rows
  if (result?.status !== 'applied' || result.failed > 0) {
    throw new Error(`Publish ${publishId} ended ${JSON.stringify(result)}`)
  }
}

/** Submits the draft (or the given operations of it) as `publisher` and applies it with the real worker task. */
export async function publish(
  api: Api,
  publisher: SeedActor,
  comment: string,
  opIds: readonly string[] | null = null,
) {
  const run = api.as(publisher)
  const { currentDraftPublish } = await run(CurrentDraft, {})
  const { submitPublish } = await run(SubmitPublish, {
    input: {
      pPublishId: currentDraftPublish!.result!.rowId,
      pComment: comment,
      pOpIds: opIds ? [...opIds] : null,
    },
  })
  await drainJobs(pool, ['applyPublish'])
  await assertApplied(submitPublish!.result!.rowId)
}

export async function hasPendingOps() {
  const { rows } = await pool.query<{ pending: boolean }>(
    `select exists (
       select 1 from app_public.publish_operation o
       join app_public.publish p on p.id = o.publish_id and p.status = 'draft'
       where o.status = 'pending'
     ) as pending`,
  )
  return rows[0]!.pending
}

/** The draft's pending operations, parents before children and each page's tree change before its content. */
async function pendingOps() {
  const { rows } = await pool.query<PendingOp>(
    `select o.id, o.tree::text, o.operation = 'publish_content' as content
     from app_public.publish_operation o
     join app_public.publish p on p.id = o.publish_id and p.status = 'draft'
     left join app_public.document_variant v
       on o.operation = 'publish_content' and o.tree <> 'collection' and v.id = o.target_id
     left join app_public.document_tree d
       on o.tree = 'document' and d.id = coalesce(
         (select n.id from app_public.document_tree n where n.document_id = v.document_id),
         o.target_id)
     left join app_public.symbol_tree s
       on o.tree = 'symbol' and s.id = coalesce(
         (select n.id from app_public.symbol_tree n where n.document_id = v.document_id),
         o.target_id)
     left join app_public.collection_item i on o.tree = 'collection' and i.id = o.target_id
     left join app_public.collection c on c.id = i.collection_id
     where o.status = 'pending'
     order by o.tree = 'document', o.tree = 'collection',
              array_position(array['categories', 'authors', 'posts', 'redirects'], c.name),
              coalesce(d.sort_path, s.sort_path, i.order_index, ''),
              o.operation = 'publish_content', o.id`,
  )
  return rows
}

/** Batches of at most `limit` content operations; tree changes join the batch of the content after them. */
function batches(ops: readonly PendingOp[], limit: number) {
  let contentBefore = 0
  const grouped = Object.groupBy(ops, (op) => {
    const batch = Math.floor(contentBefore / limit)
    if (op.content) contentBefore++
    return batch
  })
  return Object.values(grouped).flatMap((batch) => (batch ? [batch] : []))
}

/** The launch: symbols, then the collections, then the page tree section by section. */
export function launchBatches() {
  return pendingOps().then((ops) =>
    [
      ops.filter((op) => op.tree === 'symbol'),
      ...chunk(
        ops.filter((op) => op.tree === 'collection'),
        ITEMS_PER_PUBLISH,
      ),
      ...batches(
        ops.filter((op) => op.tree === 'document'),
        CONTENT_OPS_PER_PUBLISH,
      ),
    ]
      .filter((batch) => batch.length > 0)
      .map((batch) => batch.map((op) => op.id)),
  )
}

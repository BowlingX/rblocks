import { pool } from '@rblocks/backend/pg/pool'
import { drainJobs } from '@rblocks/backend/worker/run'
import {
  buildContentIndexSpec,
  SyncContentIndexSpecMutation,
} from '@rblocks/core/cms/index-spec'
import { collections } from '@rblocks/next-integration/cms/collections'
import { documentTypeRegistry } from '@rblocks/next-integration/cms/document-types'
import { schemaRegistry } from '@rblocks/next-integration/cms/schema-registry'

import type { Api } from './api.js'

/** Syncs the index spec exactly as the Next app derives and pushes it, so its first start finds nothing to reindex. */
export async function syncSpec(api: Api, machineClientId: string) {
  const spec = buildContentIndexSpec({
    components: schemaRegistry,
    documents: documentTypeRegistry,
    collections: Object.values(collections),
  })
  await api.asMachine(machineClientId, ['schema_sync'])(
    SyncContentIndexSpecMutation,
    {
      spec,
    },
  )
  await drainJobs(pool, ['reindexSearch'])
}

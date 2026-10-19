import * as z from 'zod'

import type { ToolServer } from '#tools/guard.js'

import { jsonResult } from '#tools/result.js'

import type { CollectionToolsContext } from './context.js'

import { collectionClient } from './context.js'
import { collectionCall } from './failures.js'
import { readItemState } from './item-state.js'
import { collectionNameInput } from './schemas.js'
import { ID_INPUT } from './writes.js'

const SUBMIT_NOTE =
  'It changes the live site only when someone submits the draft publish; no tool here submits it.'

const QUEUES = {
  publish_collection_item: {
    title: 'Queue a collection item publish',
    description: [
      'Queue making the draft of an item live with the draft publish, e.g.',
      'after unpublish_collection_item. Writes to a publishable collection',
      'queue themselves, so this is for drafts that are not queued.',
      SUBMIT_NOTE,
    ].join(' '),
    queue: 'publish',
    idle: 'Nothing was queued: the draft is live already, or the item is in the trash.',
    destructive: false,
  },
  unpublish_collection_item: {
    title: 'Queue a collection item unpublish',
    description: [
      'Queue taking a live item offline with the draft publish; its draft',
      'stays, and publish_collection_item queues it back.',
      SUBMIT_NOTE,
    ].join(' '),
    queue: 'unpublish',
    idle: 'Nothing was queued: the item is not live.',
    destructive: true,
  },
} as const

const OutputSchema = z.object({
  id: z.string(),
  queued: z.boolean(),
  note: z.string(),
})

export function registerQueueTool(
  server: ToolServer,
  ctx: CollectionToolsContext,
  tool: keyof typeof QUEUES,
) {
  const name = collectionNameInput(
    ctx.collections.filter((descriptor) => descriptor.publishable),
  )
  if (!name) return
  const { title, description, queue, idle, destructive } = QUEUES[tool]
  server.registerTool(
    tool,
    {
      title,
      description,
      inputSchema: z.object({ collection: name, id: ID_INPUT }),
      outputSchema: OutputSchema,
      annotations: {
        readOnlyHint: false,
        destructiveHint: destructive,
        openWorldHint: false,
      },
    },
    async ({ collection, id }) => {
      await readItemState(ctx.gql, collection, id)
      const { client } = collectionClient(ctx, collection)
      const queued = await collectionCall(() => client[queue](id))
      return jsonResult({
        id,
        queued,
        note: queued ? `Queued. ${SUBMIT_NOTE}` : idle,
      })
    },
  )
}

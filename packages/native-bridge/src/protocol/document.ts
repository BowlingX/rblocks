import * as z from 'zod'

import { defineMessages, event, request } from './catalog.js'
import { emptySchema, idSchema, ranSchema } from './primitives.js'
import { described, named } from './registry.js'

export const historySchema = named(
  'HistoryState',
  z.strictObject({ canUndo: z.boolean(), canRedo: z.boolean() }),
)

/** The tree a tree row is in. */
export const documentKindSchema = z.enum(['document', 'symbol', 'template'])

const documentTargetSchema = named(
  'DocumentTarget',
  z.strictObject({
    treeRowId: idSchema,
    kind: documentKindSchema,
    documentId: idSchema,
    variantId: described(
      idSchema,
      'The variant, which names the collaboration room.',
    ),
  }),
)

const documentStatusSchema = z.strictObject({
  status: described(
    z.enum(['idle', 'loading', 'open', 'missing', 'error']),
    'idle without a target, loading until it resolves, open once it does, missing when the node does not exist, error when loading it failed.',
  ),
  target: described(
    documentTargetSchema.nullable(),
    'The open target; it stays the previous one while another loads.',
  ),
  removed: described(z.boolean(), 'The open node was deleted live.'),
  connection: described(
    z.enum(['connecting', 'connected', 'disconnected']).nullable(),
    'Null before a room opens.',
  ),
  sync: z.enum(['synced', 'syncing']).nullable(),
  history: historySchema,
})

export const documentPageMessages = defineMessages({
  'document.status': event(
    'The open document, its sync state and undo history, whenever one of them changes.',
    documentStatusSchema,
  ),
})

export const documentNativeMessages = defineMessages({
  'history.undo': request('Undoes the last edit.', emptySchema, ranSchema),
  'history.redo': request(
    'Redoes the last undone edit.',
    emptySchema,
    ranSchema,
  ),
})

export type DocumentStatus = z.infer<typeof documentStatusSchema>
export type DocumentTarget = z.infer<typeof documentTargetSchema>

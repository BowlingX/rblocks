'use client'

import { useCallback } from 'react'

import { type MessageDescriptor, useIntl } from 'react-intl'

import type { CollectionSchema } from '#schema/collection.js'

import { useActionToast } from '#errors/use-action-toast.js'
import { type ConfirmCopy, useConfirmAction } from '#ui/dialog'

import type { CollectionRow } from './collection-row.js'
import type { CollectionMutations } from './use-collection-mutations.js'

import { messages as gridMessages } from './collection-grid.lang.js'
import { messages } from './collections-view.lang.js'
import { itemLabel } from './item-title.js'

interface BulkCopy {
  one: ConfirmCopy
  many: ConfirmCopy
  failed: MessageDescriptor
  /** The toast after success, with the row `count`. */
  done: MessageDescriptor
}

const DELETE_COPY: ConfirmCopy = {
  title: messages.deleteTitle,
  description: messages.deleteDescription,
  action: gridMessages.delete,
  destructive: true,
}

const DELETE: BulkCopy = {
  one: DELETE_COPY,
  many: { ...DELETE_COPY, title: messages.deleteManyTitle },
  failed: messages.deleteFailed,
  done: messages.deleted,
}

const PURGE_COPY: ConfirmCopy = {
  title: messages.purgeTitle,
  description: messages.purgeDescription,
  action: messages.deletePermanently,
  destructive: true,
}

const PURGE: BulkCopy = {
  one: PURGE_COPY,
  many: { ...PURGE_COPY, title: messages.purgeManyTitle },
  failed: messages.purgeFailed,
  done: messages.purged,
}

const UNPUBLISH_COPY: ConfirmCopy = {
  title: messages.unpublishTitle,
  description: messages.unpublishDescription,
  action: gridMessages.unpublish,
}

/** Groups of rows written one group after another, e.g. children before their parents. */
export type WriteStages<TRow> = (rows: readonly TRow[]) => readonly TRow[][]

const ONE_STAGE = <TRow>(rows: readonly TRow[]) => [[...rows]]

async function writeAll<TRow>(
  rows: readonly TRow[],
  write: (row: TRow) => Promise<unknown>,
) {
  const results = await Promise.allSettled(rows.map((row) => write(row)))
  const failed = results.find((result) => result.status === 'rejected')
  if (failed) throw failed.reason
}

/** A confirmed write to one row or many, naming the row or counting them, that toasts the outcome. */
function useBulkConfirm<TRow extends CollectionRow>(
  collection: CollectionSchema,
  copy: BulkCopy,
  write: (row: TRow) => Promise<unknown>,
  stages: WriteStages<TRow> = ONE_STAGE,
) {
  const intl = useIntl()
  const run = useActionToast(copy.failed)
  const runAll = useCallback(
    (rows: readonly TRow[]) =>
      run(
        () =>
          stages(rows).reduce(
            (done, stage) => done.then(() => writeAll(stage, write)),
            Promise.resolve(),
          ),
        intl.formatMessage(copy.done, { count: rows.length }),
      ),
    [run, write, stages, intl, copy.done],
  )
  return useConfirmAction(
    (rows: readonly TRow[]) => (rows.length === 1 ? copy.one : copy.many),
    runAll,
    ([first, ...rest]) =>
      first && rest.length === 0
        ? { name: itemLabel(intl, collection, first) }
        : { count: String(rest.length + 1) },
  )
}

/** Confirmed deletes, single or bulk in `removeStages`, and unpublishes of a collection's items, toasting the outcome. */
export function useItemActions(
  collection: CollectionSchema,
  mutations: CollectionMutations,
  removeStages?: WriteStages<CollectionRow>,
) {
  const intl = useIntl()
  const runUnpublish = useActionToast(messages.unpublishFailed)
  const remove = useBulkConfirm(
    collection,
    DELETE,
    mutations.remove,
    removeStages,
  )
  const unpublish = useConfirmAction(UNPUBLISH_COPY, (row: CollectionRow) =>
    runUnpublish(
      () => mutations.unpublish(row),
      intl.formatMessage(messages.unpublished),
    ),
  )
  return { remove, unpublish }
}

/** Confirmed permanent deletes of deleted items that are not live, single or bulk. */
export function usePurgeAction<TRow extends CollectionRow>(
  collection: CollectionSchema,
  mutations: CollectionMutations,
) {
  return useBulkConfirm<TRow>(collection, PURGE, mutations.purge)
}

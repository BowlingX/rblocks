'use client'

import { useCallback } from 'react'

import { type MessageDescriptor, useIntl } from 'react-intl'

import type { CollectionSchema } from '#schema/collection.js'

import { purgeConfirmCopy, useEmptyTrashConfirm } from '#editor/restore'
import { useActionToast } from '#errors/use-action-toast.js'
import { type ConfirmCopy, useConfirmAction } from '#ui/dialog'

import type { CollectionRow } from './collection-row.js'
import type { CollectionMutations } from './use-collection-mutations.js'

import { messages as gridMessages } from './collection-grid.lang.js'
import { messages } from './collections-view.lang.js'
import { deletesSubtrees } from './delete-rules.js'
import { isLive, publishKind } from './item-status.js'
import { itemLabel } from './item-title.js'

interface BulkCopy {
  one: ConfirmCopy
  many: ConfirmCopy
  failed: MessageDescriptor
  done: MessageDescriptor
}

const DELETE_COPY: ConfirmCopy = {
  title: messages.deleteTitle,
  description: messages.deleteDescription,
  action: gridMessages.delete,
  destructive: true,
}

const deleteCopy = (copy: ConfirmCopy): BulkCopy => ({
  one: copy,
  many: { ...copy, title: messages.deleteManyTitle },
  failed: messages.deleteFailed,
  done: messages.deleted,
})

const DELETE = deleteCopy(DELETE_COPY)

const DELETE_SUBTREE = deleteCopy({
  ...DELETE_COPY,
  description: messages.deleteSubtreeDescription,
})

const PURGE_COPY = purgeConfirmCopy(
  messages.purgeTitle,
  messages.purgeDescription,
)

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

async function writeAll<TRow>(
  rows: readonly TRow[],
  write: (row: TRow) => Promise<unknown>,
) {
  const results = await Promise.allSettled(rows.map((row) => write(row)))
  const failed = results.find((result) => result.status === 'rejected')
  if (failed) throw failed.reason
}

function useBulkConfirm(
  collection: CollectionSchema,
  copy: BulkCopy,
  write: (row: CollectionRow) => Promise<unknown>,
) {
  const intl = useIntl()
  const run = useActionToast(copy.failed)
  const runAll = useCallback(
    (rows: readonly CollectionRow[]) =>
      run(
        () => writeAll(rows, write),
        intl.formatMessage(copy.done, { count: rows.length }),
      ),
    [run, write, intl, copy.done],
  )
  return useConfirmAction(
    (rows: readonly CollectionRow[]) =>
      rows.length === 1 ? copy.one : copy.many,
    runAll,
    ([first, ...rest]) =>
      first && rest.length === 0
        ? { name: itemLabel(intl, collection, first) }
        : { count: String(rest.length + 1) },
  )
}

/** Confirmed deletes, single or bulk, unpublishes and queued publishes of a collection's items. */
export function useItemActions(
  collection: CollectionSchema,
  mutations: CollectionMutations,
) {
  const intl = useIntl()
  const runUnpublish = useActionToast(messages.unpublishFailed)
  const runPublish = useActionToast(messages.publishFailed)
  const remove = useBulkConfirm(
    collection,
    deletesSubtrees(collection) ? DELETE_SUBTREE : DELETE,
    mutations.remove,
  )
  const unpublish = useConfirmAction(UNPUBLISH_COPY, (row: CollectionRow) =>
    runUnpublish(
      () => mutations.unpublish(row),
      intl.formatMessage(messages.unpublished),
    ),
  )
  const publish = useCallback(
    (row: CollectionRow) =>
      runPublish(
        () => mutations.publish(row),
        intl.formatMessage(
          publishKind(row) === 'cancelUnpublish'
            ? messages.unpublishCancelled
            : messages.publishQueued,
        ),
      ),
    [intl, mutations, runPublish],
  )
  return { remove, unpublish, publish }
}

/** Confirmed permanent deletes of deleted items that are not live, single or bulk. */
export function usePurgeAction(
  collection: CollectionSchema,
  purge: (row: CollectionRow) => Promise<unknown>,
) {
  return useBulkConfirm(collection, PURGE, purge)
}

/** Confirmed permanent delete of every deleted item that is not live, closing the open item unless it stays; without `rows` in the trash there is no `request`. */
export function useEmptyTrashAction(
  mutations: CollectionMutations,
  rows: readonly CollectionRow[],
  openId: string | null,
  onOpenItem: (itemId: null) => void,
) {
  const intl = useIntl()
  const run = useActionToast(messages.purgeFailed)
  const staysOpen = rows.some((row) => row.rowId === openId && isLive(row))
  const emptyAll = useCallback(
    () =>
      run(
        async () => {
          const count = await mutations.emptyTrash()
          if (count > 0 && !staysOpen) onOpenItem(null)
          return count
        },
        (count) => intl.formatMessage(messages.purged, { count }),
      ),
    [run, mutations, staysOpen, onOpenItem, intl],
  )
  const { request, dialog } = useEmptyTrashConfirm(emptyAll)
  return { dialog, request: rows.length > 0 ? request : undefined }
}

'use client'

import { useCallback } from 'react'

import { useIntl } from 'react-intl'

import type { CollectionSchema } from '#schema/collection.js'

import { useActionToast } from '#errors/use-action-toast.js'
import { type ConfirmCopy, useConfirmAction } from '#ui/dialog'

import type { CollectionRow } from './collection-row.js'
import type { CollectionMutations } from './use-collection-mutations.js'

import { messages as gridMessages } from './collection-grid.lang.js'
import { messages } from './collections-view.lang.js'
import { itemTitle } from './item-title.js'

const DELETE_COPY: ConfirmCopy = {
  title: messages.deleteTitle,
  description: messages.deleteDescription,
  action: gridMessages.delete,
  destructive: true,
}

const DELETE_MANY_COPY: ConfirmCopy = {
  ...DELETE_COPY,
  title: messages.deleteManyTitle,
}

const UNPUBLISH_COPY: ConfirmCopy = {
  title: messages.unpublishTitle,
  description: messages.unpublishDescription,
  action: gridMessages.unpublish,
}

/** Confirmed deletes, bulk deletes and unpublishes of a collection's items, toasting the outcome. */
export function useItemActions(
  collection: CollectionSchema,
  mutations: CollectionMutations,
) {
  const intl = useIntl()
  const run = useActionToast(messages.deleteFailed)
  const runUnpublish = useActionToast(messages.unpublishFailed)
  const removeAll = useCallback(
    (rows: readonly CollectionRow[]) =>
      run(
        async () => {
          const results = await Promise.allSettled(
            rows.map((row) => mutations.remove(row)),
          )
          const failed = results.find((result) => result.status === 'rejected')
          if (failed) throw failed.reason
        },
        intl.formatMessage(messages.deleted, { count: rows.length }),
      ),
    [run, mutations, intl],
  )
  const remove = useConfirmAction(
    DELETE_COPY,
    (row: CollectionRow) => removeAll([row]),
    (row) => ({
      name:
        itemTitle(collection, row) || intl.formatMessage(gridMessages.untitled),
    }),
  )
  const removeMany = useConfirmAction(DELETE_MANY_COPY, removeAll, (rows) => ({
    count: String(rows.length),
  }))
  const unpublish = useConfirmAction(UNPUBLISH_COPY, (row: CollectionRow) =>
    runUnpublish(
      () => mutations.unpublish(row),
      intl.formatMessage(messages.unpublished),
    ),
  )
  return { remove, removeMany, unpublish }
}

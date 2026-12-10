'use client'

import { useCallback, useMemo } from 'react'

import type { CollectionSchema } from '#schema/collection.js'

import { UsageConfirm } from '#cms/references'

import type { CollectionMutations } from './use-collection-mutations.js'

import { type CollectionRow, rowIds } from './collection-row.js'
import { usePurgeAction } from './use-item-actions.js'

/** The confirmation before deleted items are deleted permanently; deleting the open item closes its panel. */
export function useItemPurgeDialog(
  collection: CollectionSchema,
  mutations: CollectionMutations,
  openId: string | null,
  onClose: () => void,
) {
  const purge = useCallback(
    async (row: CollectionRow) => {
      await mutations.purge(row)
      if (row.rowId === openId) onClose()
    },
    [mutations, openId, onClose],
  )
  const { request, dialog, subject } = usePurgeAction(collection, purge)
  const itemIds = useMemo(() => rowIds(subject), [subject])
  return { request, dialog: <UsageConfirm {...dialog} itemIds={itemIds} /> }
}

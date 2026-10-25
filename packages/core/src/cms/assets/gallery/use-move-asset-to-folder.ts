'use client'

import { useCallback } from 'react'

import { useApolloClient } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import { MoveAssetNodeMutation } from '#cms/asset-tree/operations.js'
import { useToast } from '#ui/toast'

import type { ActiveGalleryQuery } from './gallery-state.js'

import { messages as treeMessages } from './tree/asset-gallery-tree.lang.js'
import { messages } from './use-gallery-mutations.lang.js'

export function useMoveAssetToFolder(activeQuery: ActiveGalleryQuery) {
  const intl = useIntl()
  const toast = useToast()
  const client = useApolloClient()

  return useCallback(
    (
      nodeRowId: string,
      newParentId: string | null,
      parentName?: string | null,
    ) => {
      void client
        .mutate({
          mutation: MoveAssetNodeMutation,
          variables: { nodeId: nodeRowId, newParentId },
          refetchQueries: [activeQuery],
        })
        .then(
          () =>
            toast.add({
              title: intl.formatMessage(messages.assetMoved, {
                folder:
                  parentName ?? intl.formatMessage(treeMessages.uncategorized),
              }),
              type: 'success',
            }),
          () =>
            toast.add({
              title: intl.formatMessage(messages.moveAssetFailed),
              type: 'error',
            }),
        )
    },
    [client, activeQuery, intl, toast],
  )
}

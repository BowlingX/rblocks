'use client'

import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type { AssetGalleryNodesQueryVariables } from '#gql/graphql.js'

import { useToast } from '#ui/toast'

import { MoveAssetNodeMutation } from '../../asset-tree/operations.js'
import { AssetGalleryNodesQuery } from './operations.js'
import { messages as treeMessages } from './tree/asset-gallery-tree.lang.js'
import { messages } from './use-gallery-mutations.lang.js'

export function useMoveAssetToFolder(
  activeVariables: AssetGalleryNodesQueryVariables,
) {
  const intl = useIntl()
  const toast = useToast()
  const [moveMutation] = useMutation(MoveAssetNodeMutation)

  return useCallback(
    (
      nodeRowId: string,
      newParentId: string | null,
      parentName?: string | null,
    ) => {
      void moveMutation({
        variables: { nodeId: nodeRowId, newParentId },
        refetchQueries: [
          { query: AssetGalleryNodesQuery, variables: activeVariables },
        ],
        onCompleted() {
          toast.add({
            title: intl.formatMessage(messages.assetMoved, {
              folder:
                parentName ?? intl.formatMessage(treeMessages.uncategorized),
            }),
            type: 'success',
          })
        },
        onError() {
          toast.add({
            title: intl.formatMessage(messages.moveAssetFailed),
            type: 'error',
          })
        },
      })
    },
    [moveMutation, activeVariables, intl, toast],
  )
}

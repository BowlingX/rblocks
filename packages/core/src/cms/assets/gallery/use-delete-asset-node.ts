'use client'

import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type { AssetGalleryNodesQueryVariables } from '#gql/graphql.js'

import { useToast } from '#ui/toast'

import { DeleteAssetNodeMutation } from '../../asset-tree/operations.js'
import { AssetGalleryNodesQuery } from './operations.js'
import { messages } from './use-gallery-mutations.lang.js'

export function useDeleteAssetNode(
  activeVariables: AssetGalleryNodesQueryVariables,
) {
  const intl = useIntl()
  const toast = useToast()
  const [deleteMutation] = useMutation(DeleteAssetNodeMutation)

  return useCallback(
    (nodeRowId: string) => {
      void deleteMutation({
        variables: { nodeId: nodeRowId },
        refetchQueries: [
          { query: AssetGalleryNodesQuery, variables: activeVariables },
        ],
        onError() {
          toast.add({
            title: intl.formatMessage(messages.deleteAssetFailed),
            type: 'error',
          })
        },
      })
    },
    [deleteMutation, activeVariables, intl, toast],
  )
}

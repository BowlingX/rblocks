'use client'

import { useCallback } from 'react'

import { useApolloClient } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import { DeleteAssetNodeMutation } from '#cms/asset-tree/operations.js'
import { useToast } from '#ui/toast'

import type { ActiveGalleryQuery } from './gallery-state.js'

import { messages } from './use-gallery-mutations.lang.js'

export function useDeleteAssetNode(activeQuery: ActiveGalleryQuery) {
  const intl = useIntl()
  const toast = useToast()
  const client = useApolloClient()

  return useCallback(
    async (nodeRowId: string) => {
      await client
        .mutate({
          mutation: DeleteAssetNodeMutation,
          variables: { nodeId: nodeRowId },
          refetchQueries: [activeQuery],
        })
        .catch((error: unknown) => {
          toast.add({
            title: intl.formatMessage(messages.deleteAssetFailed),
            type: 'error',
          })
          throw error
        })
    },
    [client, activeQuery, intl, toast],
  )
}

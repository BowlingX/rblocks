'use client'

import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import { useToast } from '#ui/toast'

import type { ActiveGalleryQuery } from './gallery-state.js'

import { DeleteAssetNodeMutation } from '../../asset-tree/operations.js'
import { messages } from './use-gallery-mutations.lang.js'

export function useDeleteAssetNode(activeQuery: ActiveGalleryQuery) {
  const intl = useIntl()
  const toast = useToast()
  const [deleteMutation] = useMutation(DeleteAssetNodeMutation)

  return useCallback(
    async (nodeRowId: string) => {
      await deleteMutation({
        variables: { nodeId: nodeRowId },
        refetchQueries: [activeQuery],
        onError() {
          toast.add({
            title: intl.formatMessage(messages.deleteAssetFailed),
            type: 'error',
          })
        },
      })
    },
    [deleteMutation, activeQuery, intl, toast],
  )
}

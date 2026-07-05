'use client'

import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import { RenameAssetNodeMutation } from '#cms/asset-tree/operations.js'
import { useToast } from '#ui/toast'

import { messages } from './asset-edit-dialog.lang.js'

export function useAssetNodeRename(nodeId: string) {
  const intl = useIntl()
  const toast = useToast()
  const [rename, { loading }] = useMutation(RenameAssetNodeMutation)

  const renameNode = useCallback(
    (name: string) =>
      rename({
        variables: { rowId: nodeId, name },
        onError() {
          toast.add({
            title: intl.formatMessage(messages.renameFailed),
            type: 'error',
          })
        },
      }),
    [rename, nodeId, toast, intl],
  )

  return { renameNode, loading }
}

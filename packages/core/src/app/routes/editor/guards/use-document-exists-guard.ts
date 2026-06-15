'use client'

import { useSubscription } from '@apollo/client/react'
import { useNavigate } from 'react-router'

import { DocumentTreeChangedSubscription } from '#cms/document-tree'

export function useDocumentExistsGuard(documentTreeId: string | null) {
  const navigate = useNavigate()

  useSubscription(DocumentTreeChangedSubscription, {
    skip: !documentTreeId,
    onData({ data }) {
      const change = data.data?.documentTreeChanged
      if (change?.event === 'delete' && change.id === documentTreeId) {
        navigate('/', { replace: true })
      }
    },
  })
}

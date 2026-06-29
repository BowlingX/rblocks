'use client'

import { useCallback, useMemo, useState } from 'react'

import { useMutation } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type { DocumentVariantFragment as DocumentVariantData } from '#gql/graphql.js'

import { useToast } from '#ui/toast'

import { type PendingChanges, diffVariants } from './diff-variants.js'
import {
  CreateDocumentVariantMutation,
  DeleteDocumentVariantMutation,
  FetchDocumentVariantsQuery,
  UpdateDocumentVariantSettingsMutation,
} from './operations.js'
import { useDocumentVariants } from './use-document-variants.js'
import { messages } from './use-variants-form.lang.js'
import { byOrderIndexDesc } from './variant-order.js'
import {
  type VariantFormItem,
  type VariantsArrayFormData,
} from './variant-schema.js'

function toFormItem(v: DocumentVariantData): VariantFormItem {
  return {
    rowId: v.rowId,
    displayName: v.displayName,
    startAt: v.startAt ?? undefined,
    endAt: v.endAt ?? undefined,
  }
}

function variantsToFormData(
  variants: DocumentVariantData[],
): VariantsArrayFormData {
  const sorted = [...variants].toSorted(byOrderIndexDesc)
  return { variants: sorted.map((v) => toFormItem(v)) }
}

function hasChanges(pending: PendingChanges): boolean {
  return (
    pending.toUpdate.length > 0 ||
    pending.toCreate.length > 0 ||
    pending.toDelete.length > 0
  )
}

export interface VariantsFormController {
  formData: VariantsArrayFormData
  setFormData: (next: VariantsArrayFormData) => void
  pending: PendingChanges
  isDirty: boolean
  loading: boolean
  saving: boolean
  save(): Promise<void>
  reset(): void
}

export function useVariantsForm(documentId: string): VariantsFormController {
  const intl = useIntl()
  const toast = useToast()
  const { variants, loading } = useDocumentVariants(documentId, null)

  const serverFormData = useMemo(() => variantsToFormData(variants), [variants])

  const [edits, setEdits] = useState<{
    documentId: string
    data: VariantsArrayFormData
  } | null>(null)

  const formData =
    edits?.documentId === documentId ? edits.data : serverFormData

  const setFormData = useCallback(
    (next: VariantsArrayFormData) => setEdits({ documentId, data: next }),
    [documentId],
  )

  const pending = diffVariants(variants, [...formData.variants].toReversed())
  const isDirty = hasChanges(pending)

  const [saving, setSaving] = useState(false)

  const [updateMutation] = useMutation(UpdateDocumentVariantSettingsMutation)
  const [createMutation] = useMutation(CreateDocumentVariantMutation)
  const [deleteMutation] = useMutation(DeleteDocumentVariantMutation)

  const save = useCallback(async () => {
    setSaving(true)
    const refetchQueries = [
      { query: FetchDocumentVariantsQuery, variables: { documentId } },
    ]
    try {
      await Promise.all([
        ...pending.toUpdate.map((u) =>
          updateMutation({
            variables: {
              variantId: u.rowId,
              displayName: u.displayName,
              startAt: u.startAt,
              endAt: u.endAt,
              clearStart: u.clearStart,
              clearEnd: u.clearEnd,
              orderIndex: u.orderIndex,
            },
            refetchQueries,
            awaitRefetchQueries: true,
          }),
        ),
        ...pending.toCreate.map((c) =>
          createMutation({
            variables: {
              documentId,
              variantId: c.variantId,
              displayName: c.displayName,
              startAt: c.startAt,
              endAt: c.endAt,
              orderIndex: c.orderIndex,
            },
            refetchQueries,
            awaitRefetchQueries: true,
          }),
        ),
        ...pending.toDelete.map((rowId) =>
          deleteMutation({
            variables: { variantId: rowId },
            refetchQueries,
            awaitRefetchQueries: true,
          }),
        ),
      ])
      setEdits(null)
    } catch {
      toast.add({
        title: intl.formatMessage(messages.saveFailed),
        type: 'error',
      })
    } finally {
      setSaving(false)
    }
  }, [
    createMutation,
    deleteMutation,
    documentId,
    intl,
    pending,
    toast,
    updateMutation,
  ])

  const reset = useCallback(() => {
    setEdits(null)
  }, [])

  return {
    formData,
    setFormData,
    pending,
    isDirty,
    loading,
    saving,
    save,
    reset,
  }
}

'use client'

import { startTransition, useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import type { CollectionSchema } from '#schema/collection.js'

import { ErrorCode } from '#errors'
import { extractErrorCode } from '#errors/extract-error-code.js'
import { useErrorMessage } from '#errors/use-error-message.js'
import { useFormSubmitState } from '#ui/form/json-form'

import type { CollectionMutations } from './use-collection-mutations.js'

export interface StoredItem {
  rowId: string
  revision: number
  draftData?: unknown
}

export interface SaveError {
  message: string
  conflict: boolean
}

interface ItemSaveOptions {
  collection: CollectionSchema
  item: StoredItem | null
  mutations: CollectionMutations
  onSaved: () => void
}

/** Saves an item's form at the revision it was opened at, or creates it. */
export function useItemSave({
  collection,
  item,
  mutations,
  onSaved,
}: ItemSaveOptions) {
  const describeError = useErrorMessage()
  const [base] = useState(() => ({
    revision: item?.revision ?? null,
    data: item ? item.draftData : (collection.defaultValues?.() ?? {}),
  }))
  const [dirty, setDirty] = useState(false)
  const { submitting, setSubmitting } = useFormSubmitState()
  const [error, setError] = useState<SaveError | null>(null)

  const markDirty = useCallback(() => setDirty(true), [])
  const clear = useCallback(() => {
    setDirty(false)
    setError(null)
  }, [])

  const write = useCallback(
    (values: unknown) =>
      item && base.revision !== null
        ? mutations.update(item.rowId, values, base.revision)
        : mutations.create(values),
    [item, base.revision, mutations],
  )

  const save = useCallback(
    async ({ formData: values }: IChangeEvent) => {
      setSubmitting(true)
      setError(null)
      try {
        const saved = await write(values)
        startTransition(() => {
          setDirty(false)
          if (saved) onSaved()
        })
      } catch (cause) {
        startTransition(() =>
          setError({
            message: describeError(cause),
            conflict:
              extractErrorCode(cause) === ErrorCode.CollectionItemConflict,
          }),
        )
      } finally {
        startTransition(() => setSubmitting(false))
      }
    },
    [write, onSaved, describeError, setSubmitting],
  )

  return { base, dirty, markDirty, clear, submitting, error, save }
}

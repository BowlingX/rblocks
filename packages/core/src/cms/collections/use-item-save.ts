'use client'

import { startTransition, useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useIntl } from 'react-intl'

import type { CollectionSchema } from '#schema/collection.js'

import { ErrorCode } from '#errors'
import { extractErrorCode } from '#errors/extract-error-code.js'
import { useErrorMessage } from '#errors/use-error-message.js'
import { fieldErrorsSchema, useFormSubmitState } from '#ui/form/json-form'

import type { CollectionMutations } from './use-collection-mutations.js'

import {
  conflictErrorSchema,
  invalidParentField,
  valueConflicts,
} from './value-conflicts.js'

export interface StoredItem {
  rowId: string
  revision: number
  draftData?: unknown
}

export interface SaveError {
  message: string
  conflict: boolean
}

export interface ItemSaveOptions {
  collection: CollectionSchema
  item: StoredItem | null
  mutations: CollectionMutations
  onSaved: () => void
}

function useSaveFailure(
  setExtraErrors: ReturnType<typeof useFormSubmitState>['setExtraErrors'],
) {
  const intl = useIntl()
  const describeError = useErrorMessage()
  const [error, setError] = useState<SaveError | null>(null)
  const fail = useCallback(
    (cause: unknown) => {
      const conflicts = valueConflicts(cause)
      if (conflicts) {
        setExtraErrors(conflictErrorSchema(intl, conflicts))
        return
      }
      const parentField = invalidParentField(cause)
      if (parentField) {
        setExtraErrors(
          fieldErrorsSchema([
            { path: parentField, message: describeError(cause) },
          ]),
        )
        return
      }
      setError({
        message: describeError(cause),
        conflict: extractErrorCode(cause) === ErrorCode.CollectionItemConflict,
      })
    },
    [intl, describeError, setExtraErrors],
  )
  return { error, setError, fail }
}

/** Saves an item's form at the revision it was opened at, or creates it. */
export function useItemSave({
  collection,
  item,
  mutations,
  onSaved,
}: ItemSaveOptions) {
  const [base] = useState(() => ({
    revision: item?.revision ?? null,
    data: item ? item.draftData : (collection.defaultValues?.() ?? {}),
  }))
  const [dirty, setDirty] = useState(false)
  const {
    submitting,
    setSubmitting,
    extraErrors,
    setExtraErrors,
    clearExtraErrors,
  } = useFormSubmitState()
  const { error, setError, fail } = useSaveFailure(setExtraErrors)

  const markDirty = useCallback(
    (changed: boolean) => {
      setDirty(changed)
      clearExtraErrors()
    },
    [clearExtraErrors],
  )
  const clear = useCallback(() => {
    setDirty(false)
    setError(null)
    clearExtraErrors()
  }, [clearExtraErrors, setError])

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
        startTransition(() => fail(cause))
      } finally {
        startTransition(() => setSubmitting(false))
      }
    },
    [write, onSaved, fail, setSubmitting, setError],
  )

  return { base, dirty, markDirty, clear, submitting, error, extraErrors, save }
}

'use client'

import { useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useIntl } from 'react-intl'
import * as z from 'zod'

import type { RestorePlace } from '#content/collections/client.js'
import type { CollectionSchema } from '#schema/collection.js'

import { ConflictFormShell } from '#editor/restore/conflict-form-shell.jsx'
import { field } from '#schema/fields/index.js'
import { getSchemaAtPath } from '#schema/schema-at-path.js'
import { getFieldTitle } from '#schema/unwrap.js'
import { FormDialog } from '#ui/form/form-dialog'
import { useFormSubmitState, useJsonFormState } from '#ui/form/json-form'
import { createFormSchemaProps } from '#ui/form/json-form/json-schema'

import type { StoredItem } from './use-item-save.js'

import { messages } from './collections-view.lang.js'
import { itemLabel, referencedItemLabel } from './item-title.js'
import {
  conflictErrorSchema,
  type ValueConflict,
  wantedValue,
} from './value-conflicts.js'

export interface ItemRestoreConflict {
  item: StoredItem
  conflicts: readonly ValueConflict[]
  /** Where the item goes when its parent is gone. */
  place?: RestorePlace
  /** Data to restore with, when the user already changed it. */
  data?: unknown
}

/** New values for the conflicting fields by field key; null clears a taken reference. */
export type ConflictValues = Record<string, string | null>

interface ConflictDialogProps {
  collection: CollectionSchema
  conflict: ItemRestoreConflict | null
  /** Restores with the new values; resolves with the conflicts that remain. */
  onResolve: (
    values: ConflictValues,
  ) => Promise<readonly ValueConflict[] | null>
  onCancel: () => void
}

const formKey = (index: number) => `value${index}`

const suggestion = (value: string) => `${value}-2`

function useConflictForm(
  collection: CollectionSchema,
  conflicts: readonly ValueConflict[],
) {
  const intl = useIntl()
  return useMemo(() => {
    const shape: Record<string, z.ZodType> = {}
    const initial: Record<string, string> = {}
    const usages: string[] = []
    for (const [index, conflict] of conflicts.entries()) {
      const schema = getSchemaAtPath(collection.fields, conflict.field)
      const label = (schema && getFieldTitle(schema)) ?? conflict.field
      usages.push(
        intl.formatMessage(messages.usedBy, {
          field: label,
          holder: referencedItemLabel(intl, conflict.holderTitle),
        }),
      )
      if (conflict.ref) continue
      shape[formKey(index)] = field.string({ label }).min(1)
      initial[formKey(index)] = suggestion(wantedValue(collection, conflict))
    }
    return {
      schemaProps: createFormSchemaProps(z.object(shape)),
      initial,
      message: [intl.formatMessage(messages.conflictMessage), ...usages].join(
        ' ',
      ),
    }
  }, [collection, conflicts, intl])
}

function ConflictForm({
  collection,
  conflict,
  title,
  onResolve,
  onCancel,
}: ConflictDialogProps & { conflict: ItemRestoreConflict; title: string }) {
  const intl = useIntl()
  const { conflicts } = conflict
  const { schemaProps, initial, message } = useConflictForm(
    collection,
    conflicts,
  )
  const {
    extraErrors,
    setExtraErrors,
    submitting,
    setSubmitting,
    clearExtraErrors,
  } = useFormSubmitState()
  const { formData, handleChange } = useJsonFormState(initial, clearExtraErrors)

  const handleSubmit = useCallback(
    async ({ formData: values }: IChangeEvent<Record<string, string>>) => {
      const next = Object.fromEntries(
        conflicts.map((entry, index) => [
          entry.field,
          entry.ref ? null : (values?.[formKey(index)]?.trim() ?? null),
        ]),
      )
      setSubmitting(true)
      try {
        const remaining = await onResolve(next)
        if (remaining) {
          setExtraErrors(
            conflictErrorSchema(intl, remaining, (entry) =>
              formKey(
                conflicts.findIndex(
                  (candidate) => candidate.field === entry.field,
                ),
              ),
            ),
          )
        }
      } finally {
        setSubmitting(false)
      }
    },
    [conflicts, onResolve, intl, setExtraErrors, setSubmitting],
  )

  return (
    <ConflictFormShell<Record<string, string>>
      title={title}
      message={message}
      schemaProps={schemaProps}
      formData={formData}
      extraErrors={extraErrors}
      submitting={submitting}
      onChange={handleChange}
      onSubmit={handleSubmit}
      onCancel={onCancel}
    />
  )
}

/** Asks for new values of the unique fields another item took, then restores the item with them. */
export function ItemRestoreConflictDialog(props: ConflictDialogProps) {
  const intl = useIntl()
  const { collection, conflict, onCancel } = props
  const title = intl.formatMessage(messages.conflictTitle, {
    name: conflict ? itemLabel(intl, collection, conflict.item) : '',
  })
  return (
    <FormDialog open={conflict !== null} label={title} onClose={onCancel}>
      {conflict ? (
        <ConflictForm
          key={conflict.item.rowId}
          {...props}
          conflict={conflict}
          title={title}
        />
      ) : null}
    </FormDialog>
  )
}

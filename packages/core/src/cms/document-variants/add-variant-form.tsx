'use client'

import { useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useMutation } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import { FormActions } from '#app/ui/form-actions'
import { nextOrderIndex } from '#cms/tree-order'
import { JsonForm, useJsonFormState } from '#ui/form/json-form'
import { useToast } from '#ui/toast'

import { messages } from './add-variant-form.lang.js'
import {
  type AddVariantFormData,
  useAddVariantSchemaProps,
} from './add-variant-schema.js'
import {
  CreateDocumentVariantMutation,
  FetchDocumentVariantsQuery,
} from './operations.js'

const INITIAL_DATA: AddVariantFormData = { displayName: '' }

interface AddVariantFormProps {
  documentId: string
  /** Existing sibling keys, so the new variant appends instead of colliding. */
  orderIndexes: readonly string[]
}

/** Always appends, so it can never re-key a sibling into a forbidden update. */
export function AddVariantForm({
  documentId,
  orderIndexes,
}: AddVariantFormProps) {
  const intl = useIntl()
  const toast = useToast()
  const schemaProps = useAddVariantSchemaProps()
  const { formData, handleChange, reset, formKey } =
    useJsonFormState(INITIAL_DATA)
  const [saving, setSaving] = useState(false)
  const [createVariant] = useMutation(CreateDocumentVariantMutation)

  const handleSubmit = useCallback(
    async (event: IChangeEvent<AddVariantFormData>) => {
      const displayName = event.formData?.displayName?.trim()
      if (!displayName) return
      setSaving(true)
      try {
        await createVariant({
          variables: {
            documentId,
            variantId: crypto.randomUUID(),
            displayName,
            startAt: null,
            endAt: null,
            orderIndex: nextOrderIndex(orderIndexes),
          },
          refetchQueries: [
            { query: FetchDocumentVariantsQuery, variables: { documentId } },
          ],
          awaitRefetchQueries: true,
        })
        reset()
      } catch {
        toast.add({
          title: intl.formatMessage(messages.createFailed),
          type: 'error',
        })
      } finally {
        setSaving(false)
      }
    },
    [createVariant, documentId, intl, orderIndexes, reset, toast],
  )

  return (
    <JsonForm<AddVariantFormData>
      key={formKey}
      title={intl.formatMessage(messages.addVariantTitle)}
      schema={schemaProps.jsonSchema}
      uiSchema={schemaProps.uiSchema}
      validator={schemaProps.validator}
      formData={formData}
      onChange={handleChange}
      onSubmit={handleSubmit}
    >
      <FormActions
        panel
        submitting={saving}
        label={intl.formatMessage(messages.addVariantTitle)}
        submittingLabel={intl.formatMessage(messages.adding)}
      />
    </JsonForm>
  )
}

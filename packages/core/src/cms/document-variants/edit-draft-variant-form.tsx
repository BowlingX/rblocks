'use client'

import { useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useMutation } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type { DocumentVariantFragment as DocumentVariantData } from '#gql/graphql.js'

import { FormActions } from '#app/ui/form-actions'
import { JsonForm, useJsonFormState } from '#ui/form/json-form'
import { useToast } from '#ui/toast'

import {
  type DraftVariantFormData,
  useDraftVariantSchemaProps,
} from './draft-variant-schema.js'
import { messages } from './edit-draft-variant-form.lang.js'
import {
  FetchDocumentVariantsQuery,
  UpdateDocumentVariantSettingsMutation,
} from './operations.js'
import { messages as variantsFormMessages } from './use-variants-form.lang.js'

interface EditDraftVariantFormProps {
  /** The unpublished variant being edited; remount (via `key`) when it changes. */
  variant: DocumentVariantData
}

/** Lets the author rename or reschedule an unpublished draft variant. */
export function EditDraftVariantForm({ variant }: EditDraftVariantFormProps) {
  const intl = useIntl()
  const toast = useToast()
  const schemaProps = useDraftVariantSchemaProps()
  const { formData, handleChange } = useJsonFormState<DraftVariantFormData>({
    displayName: variant.displayName,
    startAt: variant.startAt ?? undefined,
    endAt: variant.endAt ?? undefined,
  })
  const [saving, setSaving] = useState(false)
  const [updateVariant] = useMutation(UpdateDocumentVariantSettingsMutation)

  const handleSubmit = useCallback(
    async (event: IChangeEvent<DraftVariantFormData>) => {
      const displayName = event.formData?.displayName?.trim()
      if (!displayName) return
      const startAt = event.formData?.startAt ?? null
      const endAt = event.formData?.endAt ?? null
      setSaving(true)
      try {
        await updateVariant({
          variables: {
            variantId: variant.rowId,
            displayName,
            startAt,
            endAt,
            clearStart: !startAt,
            clearEnd: !endAt,
            orderIndex: null,
          },
          refetchQueries: [
            {
              query: FetchDocumentVariantsQuery,
              variables: { documentId: variant.documentId },
            },
          ],
          awaitRefetchQueries: true,
        })
      } catch {
        toast.add({
          title: intl.formatMessage(variantsFormMessages.saveFailed),
          type: 'error',
        })
      } finally {
        setSaving(false)
      }
    },
    [intl, toast, updateVariant, variant.documentId, variant.rowId],
  )

  return (
    <JsonForm<DraftVariantFormData>
      title={intl.formatMessage(messages.editVariantTitle)}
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
        label={intl.formatMessage(messages.save)}
        submittingLabel={intl.formatMessage(messages.saving)}
      />
    </JsonForm>
  )
}

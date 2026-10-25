'use client'

import { useCallback } from 'react'

import { useApolloClient } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type { DocumentVariantFragment as DocumentVariantData } from '#gql/graphql.js'

import { FormActions } from '#app/ui/form-actions'
import { JsonForm, useJsonFormState } from '#ui/form/json-form'

import {
  type DraftVariantFormData,
  useDraftVariantSchemaProps,
} from './draft-variant-schema.js'
import { messages } from './edit-draft-variant-form.lang.js'
import {
  FetchDocumentVariantsQuery,
  UpdateDocumentVariantSettingsMutation,
} from './operations.js'
import {
  type DraftVariantValues,
  useDraftVariantSubmit,
} from './use-draft-variant-submit.js'
import { messages as variantsFormMessages } from './use-variants-form.lang.js'

interface EditDraftVariantFormProps {
  /** The unpublished variant being edited; remount (via `key`) when it changes. */
  variant: DocumentVariantData
}

/** Lets the author rename or reschedule an unpublished draft variant. */
export function EditDraftVariantForm({ variant }: EditDraftVariantFormProps) {
  const intl = useIntl()
  const client = useApolloClient()
  const schemaProps = useDraftVariantSchemaProps()
  const { formData, handleChange } = useJsonFormState<DraftVariantFormData>({
    displayName: variant.displayName,
    startAt: variant.startAt ?? undefined,
    endAt: variant.endAt ?? undefined,
  })
  const update = useCallback(
    (values: DraftVariantValues) =>
      client.mutate({
        mutation: UpdateDocumentVariantSettingsMutation,
        variables: {
          variantId: variant.rowId,
          ...values,
          clearStart: !values.startAt,
          clearEnd: !values.endAt,
          orderIndex: null,
        },
        refetchQueries: [
          {
            query: FetchDocumentVariantsQuery,
            variables: { documentId: variant.documentId },
          },
        ],
        awaitRefetchQueries: true,
      }),
    [client, variant.documentId, variant.rowId],
  )
  const { submitting, handleSubmit } = useDraftVariantSubmit(
    update,
    variantsFormMessages.saveFailed,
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
        submitting={submitting}
        label={intl.formatMessage(messages.save)}
        submittingLabel={intl.formatMessage(messages.saving)}
      />
    </JsonForm>
  )
}

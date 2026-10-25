'use client'

import { useCallback } from 'react'

import { useApolloClient } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import { FormActions } from '#app/ui/form-actions'
import { JsonForm, useJsonFormState } from '#ui/form/json-form'

import { messages } from './add-variant-form.lang.js'
import {
  type DraftVariantFormData,
  useDraftVariantSchemaProps,
} from './draft-variant-schema.js'
import {
  CreateDocumentVariantMutation,
  FetchDocumentVariantsQuery,
} from './operations.js'
import {
  type DraftVariantValues,
  useDraftVariantSubmit,
} from './use-draft-variant-submit.js'

const INITIAL_DATA: DraftVariantFormData = {
  displayName: '',
  startAt: undefined,
  endAt: undefined,
}

interface AddVariantFormProps {
  documentId: string
}

/** Always appends, so it can never re-key a sibling into a forbidden update. */
export function AddVariantForm({ documentId }: AddVariantFormProps) {
  const intl = useIntl()
  const client = useApolloClient()
  const schemaProps = useDraftVariantSchemaProps()
  const { formData, handleChange, reset, formKey } =
    useJsonFormState(INITIAL_DATA)
  const create = useCallback(
    async (values: DraftVariantValues) => {
      await client.mutate({
        mutation: CreateDocumentVariantMutation,
        variables: { documentId, variantId: crypto.randomUUID(), ...values },
        refetchQueries: [
          { query: FetchDocumentVariantsQuery, variables: { documentId } },
        ],
        awaitRefetchQueries: true,
      })
      reset()
    },
    [client, documentId, reset],
  )
  const { submitting, handleSubmit } = useDraftVariantSubmit(
    create,
    messages.createFailed,
  )

  return (
    <JsonForm<DraftVariantFormData>
      key={formKey}
      title={intl.formatMessage(messages.addVariantTitle)}
      collapsed
      schema={schemaProps.jsonSchema}
      uiSchema={schemaProps.uiSchema}
      validator={schemaProps.validator}
      formData={formData}
      onChange={handleChange}
      onSubmit={handleSubmit}
    >
      <FormActions
        submitting={submitting}
        label={intl.formatMessage(messages.create)}
        submittingLabel={intl.formatMessage(messages.adding)}
      />
    </JsonForm>
  )
}

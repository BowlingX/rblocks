'use client'

import { type ReactNode, useCallback, useId, useMemo } from 'react'

import { useIntl } from 'react-intl'

import type { CollectionSchema } from '#schema/collection.js'

import { FormActions } from '#app/ui/form-actions'
import { FormCustomControls } from '#editor/sidebar/form-custom-controls.jsx'
import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { FormPane } from '#ui/form/form-pane'
import { JsonForm, useJsonFormState } from '#ui/form/json-form'
import { createFormSchemaProps } from '#ui/form/json-form/json-schema'

import type { CollectionMutations } from './use-collection-mutations.js'

import { CollectionItemContext } from './collection-item-context.js'
import { messages } from './collection-item.lang.js'
import {
  type SaveError,
  type StoredItem,
  useItemSave,
} from './use-item-save.js'

export interface CollectionItemEditorProps {
  collection: CollectionSchema
  /** Heads the form's panel. */
  title: string
  /** Rendered at the end of the header, after the validation list, e.g. a close button. */
  headerActions?: ReactNode
  /** The stored item; null drafts a new one. */
  item: StoredItem | null
  mutations: CollectionMutations
  readOnly?: boolean
  /** Called after a successful save or create. */
  onSaved: () => void
  /** Loads the latest stored item after a conflicting change. */
  onReload: () => void
}

function SaveErrorAlert({
  error,
  onReload,
}: {
  error: SaveError
  onReload: () => void
}) {
  const intl = useIntl()
  return (
    <Alert
      variant="destructive"
      layout="banner"
      title={intl.formatMessage(messages.saveFailed)}
      action={
        error.conflict ? (
          <Button size="sm" variant="secondary" onClick={onReload}>
            {intl.formatMessage(messages.reload)}
          </Button>
        ) : undefined
      }
    >
      {error.message}
    </Alert>
  )
}

const LABELS = {
  create: { label: messages.create, submitting: messages.creating },
  save: { label: messages.save, submitting: messages.saving },
}

function ItemFormActions({
  formId,
  creating,
  dirty,
  submitting,
  onReset,
}: {
  formId: string
  creating: boolean
  dirty: boolean
  submitting: boolean
  onReset: () => void
}) {
  const intl = useIntl()
  const labels = creating ? LABELS.create : LABELS.save
  return (
    <FormActions
      panel
      form={formId}
      label={intl.formatMessage(labels.label)}
      submittingLabel={intl.formatMessage(labels.submitting)}
      submitting={submitting}
      disabled={!creating && !dirty}
      cancelLabel={intl.formatMessage(messages.reset)}
      cancelDisabled={!dirty}
      onCancel={onReset}
    />
  )
}

/** The fields of one collection item; a save checks the revision it was opened at. */
export function CollectionItemEditor({
  collection,
  title,
  headerActions,
  item,
  mutations,
  readOnly,
  onSaved,
  onReload,
}: CollectionItemEditorProps) {
  const intl = useIntl()
  const formId = useId()
  const schemaProps = useMemo(
    () => createFormSchemaProps(collection.fields),
    [collection],
  )
  const {
    base,
    dirty,
    markDirty,
    clear,
    submitting,
    error,
    extraErrors,
    save,
  } = useItemSave({ collection, item, mutations, onSaved })
  const { formData, handleChange, reset, formKey } = useJsonFormState(
    base.data,
    markDirty,
  )
  const handleReset = useCallback(() => {
    reset()
    clear()
  }, [reset, clear])
  const edited = useMemo(
    () => (item ? { collection: collection.name, itemId: item.rowId } : null),
    [collection.name, item],
  )
  return (
    <FormPane.Root>
      <FormPane.Body>
        <FormCustomControls>
          <CollectionItemContext value={edited}>
            <JsonForm
              key={formKey}
              id={formId}
              aria-label={intl.formatMessage(messages.formLabel)}
              title={title}
              titleSuffix={headerActions}
              schema={schemaProps.jsonSchema}
              uiSchema={schemaProps.uiSchema}
              validator={schemaProps.validator}
              formData={formData}
              extraErrors={extraErrors}
              onChange={handleChange}
              onSubmit={save}
              readonly={readOnly}
            />
          </CollectionItemContext>
        </FormCustomControls>
        {error ? <SaveErrorAlert error={error} onReload={onReload} /> : null}
      </FormPane.Body>
      {readOnly ? null : (
        <ItemFormActions
          formId={formId}
          creating={item === null}
          dirty={dirty}
          submitting={submitting}
          onReset={handleReset}
        />
      )}
    </FormPane.Root>
  )
}

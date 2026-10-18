'use client'

import { type ReactNode, useCallback, useId, useMemo } from 'react'

import { useIntl } from 'react-intl'

import type { CollectionSchema } from '#schema/collection.js'

import { FormActions } from '#app/ui/form-actions'
import { FormCustomControls } from '#editor/sidebar/form-custom-controls.jsx'
import { Alert } from '#ui/alert'
import { Button } from '#ui/button'
import { FormPane } from '#ui/form/form-pane'
import {
  JsonForm,
  useJsonFormState,
  withFormDefaults,
} from '#ui/form/json-form'
import { createFormSchemaProps } from '#ui/form/json-form/json-schema'
import { canonicalJson } from '#utils/canonical-json'

import type { CollectionMutations } from './use-collection-mutations.js'

import { CollectionItemContext } from './collection-item-context.js'
import { messages } from './collection-item.lang.js'
import { CollectionPreviewActions } from './collection-preview-actions.js'
import { ItemHistoryButton } from './item-history-dialog.js'
import {
  type ItemSaveOptions,
  type SaveError,
  type StoredItem,
  useItemSave,
} from './use-item-save.js'

export interface CollectionItemEditorProps {
  collection: CollectionSchema
  title: string
  /** Rendered at the end of the header, e.g. a close button. */
  headerActions?: ReactNode
  /** Shows the item's published versions; off while edits are unsaved, which a restore would drop. */
  onHistory?: () => void
  /** The stored item; null drafts a new one. */
  item: StoredItem | null
  mutations: CollectionMutations
  readOnly?: boolean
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

function useItemForm(options: ItemSaveOptions) {
  const schemaProps = useMemo(
    () => createFormSchemaProps(options.collection.fields),
    [options.collection],
  )
  const { base, clear, clearExtraErrors, ...saving } = useItemSave(options)
  const stored = useMemo(
    () => withFormDefaults(schemaProps, base.data),
    [schemaProps, base.data],
  )
  const storedJson = useMemo(() => canonicalJson(stored), [stored])
  const { formData, handleChange, reset, formKey } = useJsonFormState(
    stored,
    clearExtraErrors,
  )
  const dirty = useMemo(
    () => canonicalJson(formData) !== storedJson,
    [formData, storedJson],
  )
  const handleReset = useCallback(() => {
    reset()
    clear()
  }, [reset, clear])
  return {
    schemaProps,
    formData,
    handleChange,
    handleReset,
    formKey,
    dirty,
    ...saving,
  }
}

function HeaderActions({
  onHistory,
  dirty,
  children,
}: {
  onHistory?: () => void
  dirty: boolean
  children: ReactNode
}) {
  return (
    <>
      {onHistory ? (
        <ItemHistoryButton onClick={onHistory} disabled={dirty} />
      ) : null}
      {children}
    </>
  )
}

/** The fields of one collection item; a save checks the revision it was opened at. */
export function CollectionItemEditor({
  collection,
  title,
  headerActions,
  onHistory,
  item,
  mutations,
  readOnly,
  onSaved,
  onReload,
}: CollectionItemEditorProps) {
  const intl = useIntl()
  const formId = useId()
  const form = useItemForm({ collection, item, mutations, onSaved })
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
              key={form.formKey}
              id={formId}
              aria-label={intl.formatMessage(messages.formLabel)}
              title={title}
              titleSuffix={
                <HeaderActions onHistory={onHistory} dirty={form.dirty}>
                  {item ? (
                    <CollectionPreviewActions
                      collection={collection}
                      itemId={item.rowId}
                      disabled={form.submitting}
                    />
                  ) : null}
                  {headerActions}
                </HeaderActions>
              }
              schema={form.schemaProps.jsonSchema}
              uiSchema={form.schemaProps.uiSchema}
              validator={form.schemaProps.validator}
              formData={form.formData}
              extraErrors={form.extraErrors}
              onChange={form.handleChange}
              onSubmit={form.save}
              readonly={readOnly}
            />
          </CollectionItemContext>
        </FormCustomControls>
        {form.error ? (
          <SaveErrorAlert error={form.error} onReload={onReload} />
        ) : null}
      </FormPane.Body>
      {readOnly ? null : (
        <ItemFormActions
          formId={formId}
          creating={item === null}
          dirty={form.dirty}
          submitting={form.submitting}
          onReset={form.handleReset}
        />
      )}
    </FormPane.Root>
  )
}

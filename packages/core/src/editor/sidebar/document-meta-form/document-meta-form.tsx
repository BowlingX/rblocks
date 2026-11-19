'use client'

import { type ReactNode, memo, useCallback, useEffect } from 'react'

import { FormattedMessage, useIntl } from 'react-intl'

import type { DocumentTypeRegistry } from '#schema'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { useDocumentNavigation } from '#editor/document-navigation.jsx'
import {
  type DocumentLifecycle,
  useDocumentSyncStore,
} from '#editor/document-sync-store.js'
import { JsonForm, YjsFormProvider } from '#ui/form/json-form'
import { emptyState } from '#ui/shared/empty-state.js'

import { FormCustomControls } from '../form-custom-controls.js'
import { useYjsFormBinding } from '../yjs-form-binding.js'
import { messages } from './document-meta-form.lang.js'
import styles from './styles.module.css'
import { useDocumentMetaBinding } from './use-document-meta-binding.js'

function Skeleton() {
  const intl = useIntl()
  return (
    <div
      className={styles['skeleton']}
      aria-busy="true"
      aria-live="polite"
      aria-label={intl.formatMessage(messages.loadingMetadata)}
    >
      <div className={styles['skeletonRow']} />
      <div className={styles['skeletonRow']} />
      <div className={styles['skeletonRow']} />
    </div>
  )
}

function EmptyState({ children }: { children: ReactNode }) {
  return <div className={emptyState()}>{children}</div>
}

function hasRegistryEntries(registry: DocumentTypeRegistry | undefined) {
  return registry !== undefined && Object.keys(registry).length > 0
}

const LOADING_LIFECYCLES: ReadonlySet<DocumentLifecycle> = new Set([
  'loading',
  'switching',
])

function isDocumentLoading(rootDoc: unknown, lifecycle: DocumentLifecycle) {
  return !rootDoc || LOADING_LIFECYCLES.has(lifecycle)
}

function useRootDoc() {
  const navigation = useDocumentNavigation()
  return navigation?.stack[0]?.doc ?? null
}

export const DocumentMetaForm = memo(function DocumentMetaForm() {
  const { documentTypeRegistry } = useWorkspaceConfig()
  const rootDoc = useRootDoc()
  const lifecycle = useDocumentSyncStore((s) => s.lifecycle)

  const { convertedSchema, metaFieldsProxy, currentJson } =
    useDocumentMetaBinding(rootDoc, documentTypeRegistry)

  const getProxy = useCallback(
    () => rootDoc?.getMetaFieldsProxy() ?? null,
    [rootDoc],
  )
  const { pendingFormData, clearPending, registerFieldPath, handleChange } =
    useYjsFormBinding(getProxy)

  useEffect(() => {
    clearPending()
  }, [rootDoc, clearPending])

  if (isDocumentLoading(rootDoc, lifecycle)) return <Skeleton />
  if (!hasRegistryEntries(documentTypeRegistry)) {
    return (
      <EmptyState>
        <FormattedMessage defaultMessage="No document types are registered." />
      </EmptyState>
    )
  }
  if (!convertedSchema) {
    return (
      <EmptyState>
        <FormattedMessage defaultMessage="This document has no metadata schema." />
      </EmptyState>
    )
  }

  return (
    <FormCustomControls>
      <YjsFormProvider
        proxy={metaFieldsProxy}
        deferStructural={pendingFormData !== null}
        registerFieldPath={registerFieldPath}
      >
        <JsonForm
          popoverPosition="left"
          formData={selectFormData(pendingFormData, currentJson)}
          schema={convertedSchema.jsonSchema}
          uiSchema={convertedSchema.uiSchema}
          validator={convertedSchema.validator}
          onChange={handleChange}
        />
      </YjsFormProvider>
    </FormCustomControls>
  )
})

function selectFormData(
  pending: Record<string, unknown> | null,
  current: Record<string, unknown> | undefined,
) {
  return pending ?? current
}

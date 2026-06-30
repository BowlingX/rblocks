'use client'

import { useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useIntl } from 'react-intl'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { useCreateDocument } from '#cms/document-tree'
import { templateTreeDescriptor } from '#cms/template-tree'
import { useTreeData } from '#cms/tree-core'
import {
  CreateNodeJsonForm,
  useCreateNodeForm,
  useNodeErrorSchema,
  useNodeFormData,
} from '#editor/create-node'
import { CustomControlProvider } from '#ui/form/json-form'
import { Spinner } from '#ui/spinner'

import type { CreateNodeFormProps } from './create-node-popover.js'

import { messages } from './create-document-form.lang.js'
import styles from './create-document-form.module.css'
import { type DocumentTypeOption } from './create-document-schema.js'
import {
  buildCreateDocumentSourceSchemaProps,
  type CreateDocumentSourceFormData,
  initialSourceFormData,
  readSourceSelection,
} from './create-document-source-schema.js'
import { templateControls } from './template-tree-select-control.js'

export interface CreateDocumentResult {
  documentTreeRowId: string
  documentId: string
  slug: string
}

function useHasTemplates() {
  const { allNodes, loading } = useTreeData(
    templateTreeDescriptor,
    undefined,
    'cache-first',
  )
  const hasTemplates = allNodes.some((node) => node.nodeType === 'template')
  return { hasTemplates, loading }
}

export function CreateDocumentForm({
  parentId,
  onCreated,
  onCancel,
}: CreateNodeFormProps<CreateDocumentResult>) {
  const { hasTemplates, loading } = useHasTemplates()
  if (loading) {
    return (
      <div className={styles['loading']}>
        <Spinner />
      </div>
    )
  }
  return (
    <CreateDocumentFormInner
      parentId={parentId}
      onCreated={onCreated}
      onCancel={onCancel}
      hasTemplates={hasTemplates}
    />
  )
}

interface CreateDocumentFormInnerProps extends CreateNodeFormProps<CreateDocumentResult> {
  hasTemplates: boolean
}

function CreateDocumentFormInner({
  parentId,
  onCreated,
  onCancel,
  hasTemplates,
}: CreateDocumentFormInnerProps) {
  const intl = useIntl()
  const { documentTypeRegistry } = useWorkspaceConfig()
  const documentTypes = useMemo<DocumentTypeOption[]>(
    () => Object.values(documentTypeRegistry ?? {}),
    [documentTypeRegistry],
  )
  const createDocument = useCreateDocument()

  const schemaProps = useMemo(
    () =>
      buildCreateDocumentSourceSchemaProps(intl, documentTypes, hasTemplates),
    [intl, documentTypes, hasTemplates],
  )
  const { formData, applyChange } =
    useNodeFormData<CreateDocumentSourceFormData>(() =>
      initialSourceFormData(documentTypes, hasTemplates),
    )
  const { extraErrors, submitting, clearExtraErrors, submit } =
    useCreateNodeForm()
  const errorSchema = useNodeErrorSchema(messages, formData.slug)

  const handleChange = useCallback(
    (event: IChangeEvent<CreateDocumentSourceFormData>) => {
      if (event.formData) applyChange(event.formData)
      clearExtraErrors()
    },
    [applyChange, clearExtraErrors],
  )

  const handleSubmit = useCallback(
    (event: IChangeEvent<CreateDocumentSourceFormData>) => {
      const values = event.formData
      if (!values) return
      const { type, templateId } = readSourceSelection(values)
      return submit(
        () =>
          createDocument({
            name: values.name.trim(),
            slug: values.slug,
            parentId: parentId ?? null,
            type,
            templateId,
          }),
        onCreated,
        errorSchema,
      )
    },
    [createDocument, errorSchema, onCreated, parentId, submit],
  )

  return (
    <CustomControlProvider controls={templateControls}>
      <CreateNodeJsonForm<CreateDocumentSourceFormData>
        title={intl.formatMessage(messages.title)}
        ariaLabel={intl.formatMessage(messages.ariaLabel)}
        schemaProps={schemaProps}
        formData={formData}
        extraErrors={extraErrors}
        submitting={submitting}
        onChange={handleChange}
        onSubmit={handleSubmit}
        onCancel={onCancel}
      />
    </CustomControlProvider>
  )
}

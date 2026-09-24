'use client'

import { useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useIntl } from 'react-intl'

import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import {
  hasHomepage,
  useCreateDocument,
  useDocumentTreeData,
} from '#cms/document-tree'
import { templateTreeDescriptor } from '#cms/template-tree'
import { useTreeData } from '#cms/tree-core'
import {
  CreateNodeJsonForm,
  useCreateNodeForm,
  useNodeErrorSchema,
  useNodeFormData,
} from '#editor/create-node'
import { parentIdOf } from '#editor/tree-location'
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
import { CreateLocationScope } from './create-location-scope.js'
import { templateControls } from './template-tree-select-control.js'

export interface CreateDocumentResult {
  documentTreeRowId: string
  documentId: string
  slug: string
}

function useHomepageExists() {
  const { allNodes } = useDocumentTreeData(undefined, 'cache-first')
  return useMemo(() => hasHomepage(allNodes), [allNodes])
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
    <CreateLocationScope
      tree="document"
      childNodeType="document"
      controls={templateControls}
    >
      {(initialParent) => (
        <CreateDocumentFormInner
          initialParent={initialParent}
          onCreated={onCreated}
          onCancel={onCancel}
          hasTemplates={hasTemplates}
        />
      )}
    </CreateLocationScope>
  )
}

interface CreateDocumentFormInnerProps extends CreateNodeFormProps<CreateDocumentResult> {
  initialParent: string
  hasTemplates: boolean
}

function CreateDocumentFormInner({
  initialParent,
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
  const homepageExists = useHomepageExists()
  const autoSlug = useCallback(
    ({ parent }: CreateDocumentSourceFormData) =>
      homepageExists || parentIdOf(parent) !== null,
    [homepageExists],
  )

  const { formData, applyChange } =
    useNodeFormData<CreateDocumentSourceFormData>(
      () => initialSourceFormData(documentTypes, hasTemplates, initialParent),
      autoSlug,
    )
  const homepage = !autoSlug(formData)
  const schemaProps = useMemo(
    () =>
      buildCreateDocumentSourceSchemaProps(
        intl,
        documentTypes,
        hasTemplates,
        homepage,
      ),
    [intl, documentTypes, hasTemplates, homepage],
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
            slug: values.slug ?? '',
            parentId: parentIdOf(values.parent),
            type,
            templateId,
          }),
        onCreated,
        errorSchema,
      )
    },
    [createDocument, errorSchema, onCreated, submit],
  )

  return (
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
  )
}

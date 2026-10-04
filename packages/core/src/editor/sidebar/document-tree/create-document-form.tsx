'use client'

import { useCallback, useMemo } from 'react'

import { useIntl } from 'react-intl'

import {
  hasHomepage,
  useCreateDocument,
  useDocumentTreeData,
} from '#cms/document-tree'
import { templateTreeDescriptor } from '#cms/template-tree'
import { useTreeData } from '#cms/tree-core'
import {
  type CreateNodeFormProps,
  CreateNodeJsonForm,
  useNodeErrorSchema,
  useNodeFormData,
} from '#editor/create-node'
import { parentIdOf } from '#editor/tree-location'
import { LazyFallback } from '#ui/surface'

import { messages } from './create-document-form.lang.js'
import { useDocumentTypeOptions } from './create-document-schema.js'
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
    return <LazyFallback />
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
  const documentTypes = useDocumentTypeOptions()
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
  const errorSchema = useNodeErrorSchema(messages, formData.slug)

  const create = useCallback(
    (values: CreateDocumentSourceFormData) =>
      createDocument({
        name: values.name.trim(),
        slug: values.slug ?? '',
        parentId: parentIdOf(values.parent),
        ...readSourceSelection(values),
      }),
    [createDocument],
  )

  return (
    <CreateNodeJsonForm
      messages={messages}
      schemaProps={schemaProps}
      formData={formData}
      onFormData={applyChange}
      create={create}
      toErrorSchema={errorSchema}
      onCreated={onCreated}
      onCancel={onCancel}
    />
  )
}

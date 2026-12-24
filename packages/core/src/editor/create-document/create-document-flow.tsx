'use client'

import { useCallback } from 'react'

import { type MessageDescriptor, useIntl } from 'react-intl'

import type { WorkspaceKind } from '#app/routes/editor/workspace-path.js'
import type { CreatedNode } from '#cms/tree-core'

import {
  CreateLocationScope,
  CreateNodeFormActions,
  type CreateNodeFormProps,
} from '#editor/create-node'
import { PopoverStack, type PopoverStackPage } from '#ui/popover-stack'
import { LazyFallback } from '#ui/surface'

import type { DetailsFormData } from './details-schema.js'
import type { PropertyValues } from './use-start-properties.js'

import { messages } from './create-document.lang.js'
import { DetailsPage } from './details-page.js'
import {
  DocumentStartProvider,
  type DocumentStartValue,
} from './document-start-context.js'
import { documentStartControls } from './document-start-control.js'
import { PropertiesPage } from './properties-page.js'
import { useCreateForm } from './use-create-form.js'
import { type CreateDocument, useCreateSteps } from './use-create-steps.js'
import { useDocumentStartValue } from './use-document-start-value.js'

interface CreateDocumentFlowProps extends CreateNodeFormProps<CreatedNode> {
  tree: WorkspaceKind
  messages: {
    title: MessageDescriptor
    ariaLabel: MessageDescriptor
    createFailed: MessageDescriptor
  }
  onCreate: CreateDocument
}

interface CreatePagesProps extends CreateDocumentFlowProps {
  initialParent: string
  starts: DocumentStartValue | null
}

function useCreatePages({
  tree,
  messages: { title, ariaLabel, createFailed },
  initialParent,
  starts,
  onCreate,
  onCreated,
  onCancel,
}: CreatePagesProps) {
  const intl = useIntl()
  const form = useCreateForm(tree, initialParent, starts)
  const { details, setDetails, homepage, properties, loading, setValues } = form
  const steps = useCreateSteps({
    ...form,
    tree,
    createFailed,
    onCreate,
    onCreated,
  })
  const { page, submitting, errors, clearExtraErrors, editDetails } = steps

  const handleDetails = useCallback(
    (patch: Partial<DetailsFormData>) => {
      setDetails(patch)
      editDetails()
    },
    [setDetails, editDetails],
  )
  const handleValues = useCallback(
    (values: PropertyValues) => {
      setValues(values)
      clearExtraErrors()
    },
    [setValues, clearExtraErrors],
  )
  const pages: PopoverStackPage[] = [
    {
      key: 'details',
      label: intl.formatMessage(title),
      content: (
        <DetailsPage
          tree={tree}
          title={title}
          ariaLabel={ariaLabel}
          homepage={homepage}
          starts={starts !== null}
          formData={details}
          onFormData={handleDetails}
          extraErrors={errors.details}
          onSubmit={steps.submitDetails}
        >
          <CreateNodeFormActions
            next={!form.singlePage}
            disabled={loading}
            submitting={submitting}
            onCancel={onCancel}
          />
        </DetailsPage>
      ),
    },
  ]
  if (page === 'properties' && properties) {
    const label = intl.formatMessage(messages.propertiesTitle, {
      type: properties.typeLabel,
    })
    pages.push({
      key: 'properties',
      label,
      content: (
        <PropertiesPage
          title={label}
          form={properties.form}
          values={form.values}
          onValues={handleValues}
          submitting={submitting}
          extraErrors={errors.properties}
          onSubmit={steps.submitProperties}
        >
          <CreateNodeFormActions submitting={submitting} onCancel={onCancel} />
        </PropertiesPage>
      ),
    })
  }
  return { pages, back: steps.back }
}

function CreatePages(props: CreatePagesProps) {
  const { pages, back } = useCreatePages(props)
  return <PopoverStack pages={pages} onBack={back} />
}

/**
 * Creates a page, template or symbol in one popover: name, location, slug and
 * what it starts from, then the properties of its type. A type without
 * properties is created from the first page.
 */
export function CreateDocumentFlow(props: CreateDocumentFlowProps) {
  const { tree } = props
  const { value: starts, loading } = useDocumentStartValue(tree === 'symbol')
  if (loading) return <LazyFallback />
  const scope = (
    <CreateLocationScope
      tree={tree}
      childNodeType={tree}
      controls={documentStartControls}
    >
      {(initialParent) => (
        <CreatePages {...props} initialParent={initialParent} starts={starts} />
      )}
    </CreateLocationScope>
  )
  return starts ? (
    <DocumentStartProvider value={starts}>{scope}</DocumentStartProvider>
  ) : (
    scope
  )
}

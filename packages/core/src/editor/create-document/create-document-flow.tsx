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
import { PopoverStackLayer } from '#ui/popover-stack'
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

function CreatePages({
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

  const propertiesLabel = intl.formatMessage(messages.propertiesTitle, {
    type: properties?.typeLabel,
  })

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
  return (
    <>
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
      {properties && (
        <PopoverStackLayer
          open={page === 'properties'}
          label={propertiesLabel}
          onBack={steps.back}
        >
          <PropertiesPage
            title={propertiesLabel}
            form={properties.form}
            values={form.values}
            onValues={handleValues}
            submitting={submitting}
            extraErrors={errors.properties}
            onSubmit={steps.submitProperties}
          >
            <CreateNodeFormActions
              submitting={submitting}
              onCancel={onCancel}
            />
          </PropertiesPage>
        </PopoverStackLayer>
      )}
    </>
  )
}

/**
 * Creates a page, template or symbol in the stack of one popover: name, location, slug and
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

'use client'

import { type ReactNode, useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useIntl } from 'react-intl'

import type { DocumentTreeNode } from '#cms/document-tree'
import type { TreeDataSource } from '#ui/tree'

import { CustomControlProvider, useJsonFormState } from '#ui/form/json-form'
import { withRootOption } from '#ui/tree'

import type { ResolveFn } from './restore-conflict.types.js'

import { ConflictFormShell } from './conflict-form-shell.js'
import { messages } from './restore-conflict-dialog.lang.js'
import {
  type ParentConflictFormData,
  buildParentConflictSchemaProps,
} from './restore-conflict-dialog.schema.js'
import { RestoreLocationProvider } from './restore-location-context.js'
import { ROOT_OPTION_ID, restoreControls } from './restore-location-control.js'
import { useConflictSubmit } from './use-conflict-submit.js'

const INITIAL: ParentConflictFormData = { targetParent: '' }

interface ParentConflictFormProps {
  message: string
  dataSource: TreeDataSource<DocumentTreeNode>
  onResolve: ResolveFn
  onCancel: () => void
}

export function ParentConflictForm({
  message,
  dataSource,
  onResolve,
  onCancel,
}: ParentConflictFormProps) {
  const intl = useIntl()
  const schemaProps = useMemo(
    () => buildParentConflictSchemaProps(intl),
    [intl],
  )
  const { extraErrors, submitting, clearExtraErrors, submit } =
    useConflictSubmit('parent', 'targetParent', onResolve)
  const { formData, handleChange } = useJsonFormState(INITIAL, clearExtraErrors)

  const getNodeLabel = useCallback(
    (node: DocumentTreeNode) =>
      node.name.trim() || node.slug || intl.formatMessage(messages.untitled),
    [intl],
  )

  const location = useMemo(() => {
    const rootNode: DocumentTreeNode = {
      id: ROOT_OPTION_ID,
      parentId: null,
      hasChildren: false,
      slug: null,
      slugPath: null,
      orderIndex: '',
      sortPath: '',
      name: intl.formatMessage(messages.rootOption),
      type: null,
      documentId: null,
      nodeType: 'folder',
    }
    return { source: withRootOption(dataSource, rootNode), getNodeLabel }
  }, [dataSource, getNodeLabel, intl])

  const wrap = useCallback(
    (form: ReactNode) => (
      <CustomControlProvider controls={restoreControls}>
        <RestoreLocationProvider value={location}>
          {form}
        </RestoreLocationProvider>
      </CustomControlProvider>
    ),
    [location],
  )

  const handleSubmit = useCallback(
    (event: IChangeEvent<ParentConflictFormData>) => {
      const targetParent = event.formData?.targetParent
      if (!targetParent) return
      void submit(
        targetParent === ROOT_OPTION_ID
          ? { restoreToRoot: true }
          : { targetParentId: targetParent },
      )
    },
    [submit],
  )

  return (
    <ConflictFormShell<ParentConflictFormData>
      title={intl.formatMessage(messages.parentTitle)}
      message={message}
      schemaProps={schemaProps}
      formData={formData}
      extraErrors={extraErrors}
      submitting={submitting}
      onChange={handleChange}
      onSubmit={handleSubmit}
      onCancel={onCancel}
      wrap={wrap}
    />
  )
}

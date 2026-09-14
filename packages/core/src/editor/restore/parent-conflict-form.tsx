'use client'

import { type ReactNode, useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useIntl } from 'react-intl'

import { CustomControlProvider, useJsonFormState } from '#ui/form/json-form'
import { withRootOption } from '#ui/tree'

import type { ResolveFn } from './restore-conflict.types.js'
import type {
  RestoreLocationNode,
  RestoreLocationSource,
  RestoreLocationValue,
} from './restore-location-context.js'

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
  location: RestoreLocationSource
  onResolve: ResolveFn
  onCancel: () => void
}

export function ParentConflictForm({
  message,
  location,
  onResolve,
  onCancel,
}: ParentConflictFormProps) {
  const intl = useIntl()
  const schemaProps = useMemo(
    () => buildParentConflictSchemaProps(intl),
    [intl],
  )
  const { extraErrors, submitting, clearExtraErrors, submit } =
    useConflictSubmit('targetParent', onResolve)
  const { formData, handleChange } = useJsonFormState(INITIAL, clearExtraErrors)

  const getNodeLabel = useCallback(
    (node: RestoreLocationNode) =>
      node.name.trim() || node.slug || intl.formatMessage(messages.untitled),
    [intl],
  )

  const value = useMemo<RestoreLocationValue>(() => {
    const rootNode: RestoreLocationNode = {
      id: ROOT_OPTION_ID,
      parentId: null,
      hasChildren: false,
      slug: null,
      name: intl.formatMessage(messages.rootOption),
      nodeType: 'folder',
    }
    return {
      source: withRootOption(location.dataSource, rootNode),
      getNodeLabel,
      getNodeIcon: location.getNodeIcon,
      isNodeSelectable: location.isNodeSelectable,
    }
  }, [location, getNodeLabel, intl])

  const wrap = useCallback(
    (form: ReactNode) => (
      <CustomControlProvider controls={restoreControls}>
        <RestoreLocationProvider value={value}>{form}</RestoreLocationProvider>
      </CustomControlProvider>
    ),
    [value],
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

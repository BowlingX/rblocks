'use client'

import { type ReactNode, useCallback, useMemo } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useIntl } from 'react-intl'

import {
  TREE_ROOT_OPTION_ID,
  TreeLocationProvider,
  type TreeLocationSource,
  treeLocationControls,
  useTreeLocationValue,
} from '#editor/tree-location'
import { CustomControlProvider, useJsonFormState } from '#ui/form/json-form'

import type { ResolveFn } from './restore-conflict.types.js'

import { ConflictFormShell } from './conflict-form-shell.js'
import { messages } from './restore-conflict-dialog.lang.js'
import {
  type ParentConflictFormData,
  buildParentConflictSchemaProps,
} from './restore-conflict-dialog.schema.js'
import { useConflictSubmit } from './use-conflict-submit.js'

const INITIAL: ParentConflictFormData = { targetParent: '' }

interface ParentConflictFormProps {
  message: string
  location: TreeLocationSource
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

  const value = useTreeLocationValue(location)

  const wrap = useCallback(
    (form: ReactNode) =>
      value ? (
        <CustomControlProvider controls={treeLocationControls}>
          <TreeLocationProvider value={value}>{form}</TreeLocationProvider>
        </CustomControlProvider>
      ) : null,
    [value],
  )

  const handleSubmit = useCallback(
    (event: IChangeEvent<ParentConflictFormData>) => {
      const targetParent = event.formData?.targetParent
      if (!targetParent) return
      void submit(
        targetParent === TREE_ROOT_OPTION_ID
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

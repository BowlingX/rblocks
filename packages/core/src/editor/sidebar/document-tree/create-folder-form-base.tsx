'use client'

import { useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { type MessageDescriptor, useIntl } from 'react-intl'

import type { WorkspaceKind } from '#app/routes/editor/workspace-path.js'

import { isFolderNameConflict } from '#cms/tree-core'
import { CreateNodeJsonForm, useCreateNodeForm } from '#editor/create-node'
import { parentIdOf } from '#editor/tree-location'
import { fieldErrorSchema } from '#ui/form/json-form'

import {
  type CreateFolderFormData,
  useCreateFolderSchemaProps,
} from './create-folder-schema.js'
import { CreateLocationScope } from './create-location-scope.js'

export interface CreateFolderMessages {
  title: MessageDescriptor
  ariaLabel: MessageDescriptor
  nameConflict: MessageDescriptor
  createFailed: MessageDescriptor
}

interface CreateFolderFormBaseProps<TResult> {
  tree: WorkspaceKind
  onCreated?: (result: TResult) => void
  onCancel?: () => void
  onCreate: (input: {
    name: string
    parentId: string | null
  }) => Promise<TResult>
  messages: CreateFolderMessages
}

/** Shared "create a folder" form, parameterized by the create mutation. */
export function CreateFolderFormBase<TResult>({
  tree,
  ...props
}: CreateFolderFormBaseProps<TResult>) {
  return (
    <CreateLocationScope tree={tree} childNodeType="folder">
      {(initialParent) => (
        <CreateFolderForm {...props} initialParent={initialParent} />
      )}
    </CreateLocationScope>
  )
}

interface CreateFolderFormProps<TResult> extends Omit<
  CreateFolderFormBaseProps<TResult>,
  'tree'
> {
  initialParent: string
}

function CreateFolderForm<TResult>({
  onCreated,
  onCancel,
  onCreate,
  messages,
  initialParent,
}: CreateFolderFormProps<TResult>) {
  const intl = useIntl()
  const schemaProps = useCreateFolderSchemaProps()
  const [formData, setFormData] = useState<CreateFolderFormData>(() => ({
    name: '',
    parent: initialParent,
  }))
  const { extraErrors, submitting, clearExtraErrors, submit } =
    useCreateNodeForm()

  const folderErrorSchema = useCallback(
    (error: unknown) =>
      fieldErrorSchema(
        intl.formatMessage(
          isFolderNameConflict(error)
            ? messages.nameConflict
            : messages.createFailed,
        ),
        'name',
      ),
    [intl, messages],
  )

  const handleChange = useCallback(
    (event: IChangeEvent<CreateFolderFormData>) => {
      setFormData((previous) => event.formData ?? previous)
      clearExtraErrors()
    },
    [clearExtraErrors],
  )

  const handleSubmit = useCallback(
    (event: IChangeEvent<CreateFolderFormData>) => {
      const name = (event.formData?.name ?? '').trim()
      const parentId = parentIdOf(event.formData?.parent ?? '')
      return submit(
        () => onCreate({ name, parentId }),
        onCreated,
        folderErrorSchema,
      )
    },
    [onCreate, folderErrorSchema, onCreated, submit],
  )

  return (
    <CreateNodeJsonForm<CreateFolderFormData>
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

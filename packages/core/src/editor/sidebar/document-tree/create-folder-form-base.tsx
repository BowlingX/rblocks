'use client'

import { useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { type MessageDescriptor, useIntl } from 'react-intl'

import { FolderNameConflictError, hasGraphQLErrorCode } from '#cms/tree-core'
import {
  CreateNodeJsonForm,
  slugify,
  useCreateNodeForm,
} from '#editor/create-node'
import { ErrorCode } from '#errors'
import { fieldErrorSchema } from '#ui/form/json-form'

import {
  type CreateFolderFormData,
  useCreateFolderSchemaProps,
} from './create-folder-schema.js'

export interface CreateFolderMessages {
  title: MessageDescriptor
  ariaLabel: MessageDescriptor
  nameConflict: MessageDescriptor
  createFailed: MessageDescriptor
}

interface CreateFolderFormBaseProps<TResult> {
  parentId?: string | null
  onCreated?: (result: TResult) => void
  onCancel?: () => void
  /** Receives the derived slug too; trees that let the server pick may ignore it. */
  onCreate: (input: {
    name: string
    parentId: string | null
    slug: string
  }) => Promise<TResult>
  messages: CreateFolderMessages
}

const INITIAL_DATA: CreateFolderFormData = { name: '' }

function isNameConflict(error: unknown) {
  return (
    error instanceof FolderNameConflictError ||
    hasGraphQLErrorCode(error, ErrorCode.FolderNameConflict)
  )
}

/** Shared "create a folder" form, parameterized by the create mutation. */
export function CreateFolderFormBase<TResult>({
  parentId,
  onCreated,
  onCancel,
  onCreate,
  messages,
}: CreateFolderFormBaseProps<TResult>) {
  const intl = useIntl()
  const schemaProps = useCreateFolderSchemaProps()
  const [formData, setFormData] = useState<CreateFolderFormData>(INITIAL_DATA)
  const { extraErrors, submitting, clearExtraErrors, submit } =
    useCreateNodeForm()

  const folderErrorSchema = useCallback(
    (error: unknown) =>
      fieldErrorSchema(
        intl.formatMessage(
          isNameConflict(error) ? messages.nameConflict : messages.createFailed,
        ),
        'name',
      ),
    [intl, messages],
  )

  const handleChange = useCallback(
    (event: IChangeEvent<CreateFolderFormData>) => {
      setFormData(event.formData ?? INITIAL_DATA)
      clearExtraErrors()
    },
    [clearExtraErrors],
  )

  const handleSubmit = useCallback(
    (event: IChangeEvent<CreateFolderFormData>) => {
      const name = (event.formData?.name ?? '').trim()
      return submit(
        () =>
          onCreate({ name, parentId: parentId ?? null, slug: slugify(name) }),
        onCreated,
        folderErrorSchema,
      )
    },
    [onCreate, folderErrorSchema, onCreated, parentId, submit],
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

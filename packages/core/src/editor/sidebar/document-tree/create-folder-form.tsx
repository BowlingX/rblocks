'use client'

import { useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useIntl } from 'react-intl'

import { FolderNameConflictError, useCreateFolder } from '#cms/document-tree'
import { CreateNodeJsonForm, useCreateNodeForm } from '#editor/create-node'
import { fieldErrorSchema } from '#ui/form/json-form'

import { messages } from './create-folder-form.lang.js'
import {
  type CreateFolderFormData,
  useCreateFolderSchemaProps,
} from './create-folder-schema.js'

export interface CreateFolderResult {
  documentTreeRowId: string
}

export interface CreateFolderFormProps {
  parentId?: string | null
  onCreated?: (result: CreateFolderResult) => void
  onCancel?: () => void
}

const INITIAL_DATA: CreateFolderFormData = { name: '' }

export function CreateFolderForm({
  parentId,
  onCreated,
  onCancel,
}: CreateFolderFormProps) {
  const intl = useIntl()
  const schemaProps = useCreateFolderSchemaProps()
  const [formData, setFormData] = useState<CreateFolderFormData>(INITIAL_DATA)
  const { extraErrors, submitting, clearExtraErrors, submit } =
    useCreateNodeForm()
  const createFolder = useCreateFolder()

  const folderErrorSchema = useCallback(
    (error: unknown) => {
      const message =
        error instanceof FolderNameConflictError
          ? intl.formatMessage(messages.nameConflict)
          : intl.formatMessage(messages.createFailed)
      return fieldErrorSchema(message, 'name')
    },
    [intl],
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
        () => createFolder({ name, parentId: parentId ?? null }),
        onCreated,
        folderErrorSchema,
      )
    },
    [createFolder, folderErrorSchema, onCreated, parentId, submit],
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

'use client'

import { useCallback, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useIntl } from 'react-intl'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { useCreateAssetFolder } from '#cms/asset-tree'
import { FolderNameConflictError, hasGraphQLErrorCode } from '#cms/tree-core'
import {
  CreateNodeJsonForm,
  slugify,
  useCreateNodeForm,
} from '#editor/create-node'
import { type CreateNodeFormProps } from '#editor/sidebar/document-tree'
import { ErrorCode } from '#errors'
import { CustomControlProvider, fieldErrorSchema } from '#ui/form/json-form'

import { GALLERY_ROOT_ID } from '../gallery-state.js'
import { assetFolderParentControls } from './asset-folder-parent-control.js'
import { messages } from './create-asset-folder-form.lang.js'
import {
  type CreateAssetFolderFormData,
  createAssetFolderDefinition,
} from './create-asset-folder-schema.js'

export interface CreateAssetFolderResult {
  assetTreeRowId: string
  parentId: string | null
}

function isNameConflict(error: unknown) {
  return (
    error instanceof FolderNameConflictError ||
    hasGraphQLErrorCode(error, ErrorCode.FolderNameConflict)
  )
}

export function CreateAssetFolderForm({
  parentId,
  onCreated,
  onCancel,
}: CreateNodeFormProps<CreateAssetFolderResult>) {
  const intl = useIntl()
  const schemaProps = useFormSchemaProps(createAssetFolderDefinition)
  const [formData, setFormData] = useState<CreateAssetFolderFormData>({
    name: '',
    parentId: parentId ?? GALLERY_ROOT_ID,
  })
  const { extraErrors, submitting, clearExtraErrors, submit } =
    useCreateNodeForm()
  const createFolder = useCreateAssetFolder()

  const folderErrorSchema = useCallback(
    (error: unknown) =>
      fieldErrorSchema(
        intl.formatMessage(
          isNameConflict(error) ? messages.nameConflict : messages.createFailed,
        ),
        'name',
      ),
    [intl],
  )

  const handleChange = useCallback(
    (event: IChangeEvent<CreateAssetFolderFormData>) => {
      setFormData((previous) => event.formData ?? { ...previous, name: '' })
      clearExtraErrors()
    },
    [clearExtraErrors],
  )

  const handleSubmit = useCallback(
    (event: IChangeEvent<CreateAssetFolderFormData>) => {
      const name = (event.formData?.name ?? '').trim()
      const selectedParent = event.formData?.parentId ?? GALLERY_ROOT_ID
      const parent = selectedParent === GALLERY_ROOT_ID ? null : selectedParent
      return submit(
        async () => {
          const result = await createFolder({
            name,
            slug: slugify(name),
            parentId: parent,
          })
          return { ...result, parentId: parent }
        },
        onCreated,
        folderErrorSchema,
      )
    },
    [createFolder, folderErrorSchema, onCreated, submit],
  )

  return (
    <CustomControlProvider controls={assetFolderParentControls}>
      <CreateNodeJsonForm<CreateAssetFolderFormData>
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
    </CustomControlProvider>
  )
}

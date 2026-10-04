'use client'

import { useCallback, useState } from 'react'

import type { IntlShape } from 'react-intl'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { assetTreeDescriptor } from '#cms/asset-tree'
import { useCreateTreeFolder } from '#cms/tree-core'
import {
  type CreateNodeFormProps,
  CreateNodeJsonForm,
  CreateNodePopover,
  type CreateNodeTriggerProps,
  FOLDER_POPOVER,
  folderMessages,
  nodeNameField,
  useFolderErrorSchema,
} from '#editor/create-node'
import { type PropsOf, defineComponent, field } from '#schema'
import { CustomControlProvider } from '#ui/form/json-form'

import { GALLERY_ROOT_ID } from '../gallery-state.js'
import {
  assetFolderParentControls,
  assetFolderParentField,
} from './asset-folder-parent-control.js'
import { messages } from './create-asset-folder-form.lang.js'

function createAssetFolderDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'createAssetFolder',
    props: field.object({
      name: nodeNameField(intl, {
        namePlaceholder: folderMessages.namePlaceholder,
      }),
      parentId: assetFolderParentField(field.string(), {
        label: intl.formatMessage(messages.parentLabel),
        control: { name: 'assetFolderParent' },
      }),
    }),
  })
}

type CreateAssetFolderFormData = PropsOf<
  ReturnType<typeof createAssetFolderDefinition>
>

export interface CreateAssetFolderResult {
  rowId: string
  parentId: string | null
}

function CreateAssetFolderForm({
  parentId,
  onCreated,
  onCancel,
}: CreateNodeFormProps<CreateAssetFolderResult>) {
  const schemaProps = useFormSchemaProps(createAssetFolderDefinition)
  const [formData, setFormData] = useState<CreateAssetFolderFormData>({
    name: '',
    parentId: parentId ?? GALLERY_ROOT_ID,
  })
  const createFolder = useCreateTreeFolder(assetTreeDescriptor)
  const toErrorSchema = useFolderErrorSchema()

  const create = useCallback(
    async ({ name, parentId: selected }: CreateAssetFolderFormData) => {
      const parent = selected === GALLERY_ROOT_ID ? null : selected
      const rowId = await createFolder({ name: name.trim(), parentId: parent })
      return { rowId, parentId: parent }
    },
    [createFolder],
  )

  return (
    <CustomControlProvider controls={assetFolderParentControls}>
      <CreateNodeJsonForm
        messages={folderMessages}
        schemaProps={schemaProps}
        formData={formData}
        onFormData={setFormData}
        create={create}
        toErrorSchema={toErrorSchema}
        onCreated={onCreated}
        onCancel={onCancel}
      />
    </CustomControlProvider>
  )
}

export function CreateAssetFolderPopover(
  props: CreateNodeTriggerProps<CreateAssetFolderResult>,
) {
  return (
    <CreateNodePopover {...props} {...FOLDER_POPOVER}>
      {(formProps) => <CreateAssetFolderForm {...formProps} />}
    </CreateNodePopover>
  )
}

'use client'

import { useCallback, useState } from 'react'

import type { WorkspaceKind } from '#app/routes/editor/workspace-path.js'

import { documentTreeDescriptor } from '#cms/document-tree'
import { symbolTreeDescriptor } from '#cms/symbol-tree'
import { templateTreeDescriptor } from '#cms/template-tree'
import { type SubtreeSource, useCreateTreeFolder } from '#cms/tree-core'
import {
  type CreateNodeFormProps,
  CreateNodeJsonForm,
  CreateNodePopover,
  type CreateNodeTriggerProps,
  FOLDER_POPOVER,
  folderMessages,
  useFolderErrorSchema,
} from '#editor/create-node'
import { parentIdOf } from '#editor/tree-location'

import {
  type CreateFolderFormData,
  useCreateFolderSchemaProps,
} from './create-folder-schema.js'
import { CreateLocationScope } from './create-location-scope.js'

const FOLDER_TREES: Record<WorkspaceKind, SubtreeSource> = {
  document: documentTreeDescriptor,
  symbol: symbolTreeDescriptor,
  template: templateTreeDescriptor,
}

interface CreateFolderFormProps extends CreateNodeFormProps<string> {
  tree: WorkspaceKind
  initialParent: string
}

function CreateFolderForm({
  tree,
  initialParent,
  onCreated,
  onCancel,
}: CreateFolderFormProps) {
  const onCreate = useCreateTreeFolder(FOLDER_TREES[tree])
  const schemaProps = useCreateFolderSchemaProps()
  const [formData, setFormData] = useState<CreateFolderFormData>(() => ({
    name: '',
    parent: initialParent,
  }))
  const toErrorSchema = useFolderErrorSchema()
  const create = useCallback(
    ({ name, parent }: CreateFolderFormData) =>
      onCreate({ name: name.trim(), parentId: parentIdOf(parent) }),
    [onCreate],
  )

  return (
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
  )
}

interface CreateFolderPopoverProps extends CreateNodeTriggerProps<string> {
  tree: WorkspaceKind
}

export function CreateFolderPopover({
  tree,
  ...props
}: CreateFolderPopoverProps) {
  return (
    <CreateNodePopover {...props} {...FOLDER_POPOVER}>
      {(formProps) => (
        <CreateLocationScope tree={tree} childNodeType="folder">
          {(initialParent) => (
            <CreateFolderForm
              {...formProps}
              tree={tree}
              initialParent={initialParent}
            />
          )}
        </CreateLocationScope>
      )}
    </CreateNodePopover>
  )
}

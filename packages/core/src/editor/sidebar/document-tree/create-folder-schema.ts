import { type IntlShape } from 'react-intl'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { folderMessages, nodeNameField } from '#editor/create-node'
import { locationField } from '#editor/tree-location'
import { type PropsOf, defineComponent, field } from '#schema'

function createFolderDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'createFolder',
    props: field.object({
      name: nodeNameField(intl, {
        namePlaceholder: folderMessages.namePlaceholder,
      }),
      parent: locationField(intl),
    }),
  })
}

export function useCreateFolderSchemaProps() {
  return useFormSchemaProps(createFolderDefinition)
}

export type CreateFolderFormData = PropsOf<
  ReturnType<typeof createFolderDefinition>
>

import { type IntlShape } from 'react-intl'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { locationField } from '#editor/tree-location'
import { type PropsOf, defineComponent, field } from '#schema'

import { messages } from './create-folder-schema.lang.js'

function createFolderDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'createFolder',
    props: field.object({
      name: field
        .string({
          label: intl.formatMessage(messages.nameLabel),
          placeholder: intl.formatMessage(messages.namePlaceholder),
        })
        .min(1, { message: intl.formatMessage(messages.nameRequired) }),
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

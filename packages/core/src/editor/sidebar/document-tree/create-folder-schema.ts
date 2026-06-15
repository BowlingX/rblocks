import { type IntlShape } from 'react-intl'

import { useFormSchemaProps } from '#app/intl/use-form-schema-props.js'
import { type PropsOf } from '#schema'

import { createNameOnlyDefinition } from '../../name-only-schema.js'
import { messages } from './create-folder-schema.lang.js'

function createFolderDefinition(intl: IntlShape) {
  return createNameOnlyDefinition('createFolder', intl, messages)
}

export function useCreateFolderSchemaProps() {
  return useFormSchemaProps(createFolderDefinition)
}

export type CreateFolderFormData = PropsOf<
  ReturnType<typeof createFolderDefinition>
>

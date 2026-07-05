import type { IntlShape } from 'react-intl'

import { type PropsOf, defineComponent, field } from '#schema'

import { assetFolderParentField } from './asset-folder-parent-control.js'
import { messages } from './create-asset-folder-form.lang.js'

export function createAssetFolderDefinition(intl: IntlShape) {
  const name = field
    .string({
      label: intl.formatMessage(messages.nameLabel),
      placeholder: intl.formatMessage(messages.namePlaceholder),
    })
    .min(1, { message: intl.formatMessage(messages.nameRequired) })

  const parentId = assetFolderParentField(field.string(), {
    label: intl.formatMessage(messages.parentLabel),
    control: { name: 'assetFolderParent' },
  })

  return defineComponent({
    type: 'createAssetFolder',
    props: field.object({ name, parentId }),
  })
}

export type CreateAssetFolderFormData = PropsOf<
  ReturnType<typeof createAssetFolderDefinition>
>

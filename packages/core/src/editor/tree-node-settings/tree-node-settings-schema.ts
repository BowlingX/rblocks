import type { IntlShape } from 'react-intl'

import { slugField } from '#editor/create-node'
import { defineComponent, field } from '#schema'

import { treeIconField } from './tree-icon-control.js'
import { messages } from './tree-node-settings.lang.js'

/** `none`: page-tree folders; `optional`: a root page that may become the homepage. */
export type SlugMode = 'none' | 'required' | 'optional'

export interface TreeNodeSettingsFormData {
  name: string
  slug?: string
  icon?: string
}

function slugDescription(intl: IntlShape, mode: SlugMode, prefix: string) {
  if (mode === 'optional') return intl.formatMessage(messages.slugHomepage)
  if (!prefix) return
  return intl.formatMessage(messages.slugBelow, { prefix })
}

export function buildTreeNodeSettingsDefinition(
  intl: IntlShape,
  mode: SlugMode,
  slugPrefix: string,
) {
  const name = field
    .string({ label: intl.formatMessage(messages.nameLabel) })
    .min(1, { message: intl.formatMessage(messages.nameRequired) })
  const icon = treeIconField(field.string().default(''), {
    label: intl.formatMessage(messages.iconLabel),
    placeholder: intl.formatMessage(messages.iconPlaceholder),
    control: { name: 'treeIcon' },
  })
  if (mode === 'none') {
    return defineComponent({
      type: 'treeNodeSettings',
      props: field.object({ name, icon }),
    })
  }
  const slug = slugField(intl, {
    allowEmpty: mode === 'optional',
    description: slugDescription(intl, mode, slugPrefix),
  })
  return defineComponent({
    type: 'treeNodeSettings',
    props: field.object({ name, slug, icon }),
  })
}

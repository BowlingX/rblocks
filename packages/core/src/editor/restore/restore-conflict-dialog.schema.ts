import type { IntlShape } from 'react-intl'

import { slugField } from '#editor/create-node'
import { createNameOnlyDefinition } from '#editor/name-only-schema.js'
import { treeLocationField } from '#editor/tree-location'
import { type PropsOf, defineComponent, field } from '#schema'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'

import { messages } from './restore-conflict-dialog.schema.lang.js'

function buildSlugConflictDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'restoreSlugConflict',
    props: field.object({
      slug: slugField(intl, {
        label: messages.slugLabel,
        placeholder: intl.formatMessage(messages.slugPlaceholder),
        required: messages.slugRequired,
      }),
    }),
  })
}

/** Schema props of the slug and name conflict forms. */
export const textConflictSchemaProps = {
  slug: (intl: IntlShape) =>
    componentSchemaToFormSchemaProps(buildSlugConflictDefinition(intl)),
  name: (intl: IntlShape) =>
    componentSchemaToFormSchemaProps(
      createNameOnlyDefinition('restoreNameConflict', intl, messages),
    ),
}

function buildParentConflictDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'restoreParentConflict',
    props: field.object({
      targetParent: treeLocationField(
        field
          .string()
          .min(1, { message: intl.formatMessage(messages.locationRequired) }),
        {
          label: intl.formatMessage(messages.locationLabel),
          placeholder: intl.formatMessage(messages.locationPlaceholder),
          control: { name: 'treeLocation' },
        },
      ),
    }),
  })
}

export function buildParentConflictSchemaProps(intl: IntlShape) {
  return componentSchemaToFormSchemaProps(buildParentConflictDefinition(intl))
}

export type ParentConflictFormData = PropsOf<
  ReturnType<typeof buildParentConflictDefinition>
>

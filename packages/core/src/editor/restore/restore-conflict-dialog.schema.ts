import type { IntlShape } from 'react-intl'

import { SLUG_PATTERN } from '#cms/tree-core'
import { treeLocationField } from '#editor/tree-location'
import { errorMessages } from '#errors/error-messages.js'
import { type PropsOf, defineComponent, field } from '#schema'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'

import { messages } from './restore-conflict-dialog.schema.lang.js'

export function buildSlugConflictDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'restoreSlugConflict',
    props: field.object({
      slug: field
        .string({
          label: intl.formatMessage(messages.slugLabel),
          placeholder: intl.formatMessage(messages.slugPlaceholder),
        })
        .min(1, { message: intl.formatMessage(messages.slugRequired) })
        .regex(SLUG_PATTERN, {
          message: intl.formatMessage(errorMessages.INVALID_SLUG),
        }),
    }),
  })
}

export function buildSlugConflictSchemaProps(intl: IntlShape) {
  return componentSchemaToFormSchemaProps(buildSlugConflictDefinition(intl))
}

export type SlugConflictFormData = PropsOf<
  ReturnType<typeof buildSlugConflictDefinition>
>

export function buildNameConflictDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'restoreNameConflict',
    props: field.object({
      name: field
        .string({
          label: intl.formatMessage(messages.nameLabel),
          placeholder: intl.formatMessage(messages.namePlaceholder),
        })
        .min(1, { message: intl.formatMessage(messages.nameRequired) }),
    }),
  })
}

export function buildNameConflictSchemaProps(intl: IntlShape) {
  return componentSchemaToFormSchemaProps(buildNameConflictDefinition(intl))
}

export type NameConflictFormData = PropsOf<
  ReturnType<typeof buildNameConflictDefinition>
>

export function buildParentConflictDefinition(intl: IntlShape) {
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

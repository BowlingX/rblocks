import type { IntlShape, MessageDescriptor } from 'react-intl'

import { PAGE_SLUG_PATTERN, SLUG_PATTERN } from '#cms/tree-core'
import { ErrorCode } from '#errors'
import { errorMessages } from '#errors/error-messages.js'
import { field } from '#schema'

import { messages } from './slug-field.lang.js'

/** Refusals that are about a form's `slug` field. */
export const SLUG_FIELD_BY_CODE = {
  [ErrorCode.SlugConflict]: 'slug',
  [ErrorCode.InvalidSlug]: 'slug',
  [ErrorCode.HomepageNesting]: 'slug',
  [ErrorCode.HomepageTaken]: 'slug',
} as const

interface SlugFieldOptions {
  /** An empty slug is valid: a root page that becomes the homepage. */
  allowEmpty?: boolean
  placeholder?: string
  description?: string
  label?: MessageDescriptor
  required?: MessageDescriptor
}

export function slugField(
  intl: IntlShape,
  {
    allowEmpty = false,
    placeholder,
    description,
    label = messages.slugLabel,
    required = messages.slugRequired,
  }: SlugFieldOptions = {},
) {
  const slug = field.string({
    label: intl.formatMessage(label),
    placeholder,
    description,
  })
  const invalid = { message: intl.formatMessage(errorMessages.INVALID_SLUG) }
  if (allowEmpty) return slug.regex(PAGE_SLUG_PATTERN, invalid).optional()
  return slug
    .min(1, { message: intl.formatMessage(required) })
    .regex(SLUG_PATTERN, invalid)
}

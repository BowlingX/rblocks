import type { IntlShape } from 'react-intl'

import { PAGE_SLUG_PATTERN, SLUG_PATTERN } from '#cms/tree-core'
import { errorMessages } from '#errors/error-messages.js'
import { field } from '#schema'

import { messages } from './slug-field.lang.js'

interface SlugFieldOptions {
  /** An empty slug is valid: a root page that becomes the homepage. */
  allowEmpty?: boolean
  placeholder?: string
  description?: string
}

export function slugField(
  intl: IntlShape,
  { allowEmpty = false, placeholder, description }: SlugFieldOptions = {},
) {
  const slug = field.string({
    label: intl.formatMessage(messages.slugLabel),
    placeholder,
    description,
  })
  const invalid = { message: intl.formatMessage(errorMessages.INVALID_SLUG) }
  if (allowEmpty) return slug.regex(PAGE_SLUG_PATTERN, invalid).optional()
  return slug
    .min(1, { message: intl.formatMessage(messages.slugRequired) })
    .regex(SLUG_PATTERN, invalid)
}

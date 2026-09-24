import { useCallback } from 'react'

import { type MessageDescriptor, useIntl } from 'react-intl'

import { hasGraphQLErrorCode, isSlugConflict } from '#cms/tree-core'
import { ErrorCode } from '#errors'
import { errorMessages } from '#errors/error-messages.js'
import { fieldErrorSchema } from '#ui/form/json-form'

export interface NodeErrorMessages {
  slugConflict: MessageDescriptor
  createFailed: MessageDescriptor
}

export function useNodeErrorSchema(
  messages: NodeErrorMessages,
  slug: string | undefined,
) {
  const intl = useIntl()
  return useCallback(
    (error: unknown) => {
      if (isSlugConflict(error)) {
        return fieldErrorSchema(
          intl.formatMessage(messages.slugConflict, { slug: slug ?? '' }),
          'slug',
        )
      }
      if (hasGraphQLErrorCode(error, ErrorCode.HomepageNesting)) {
        return fieldErrorSchema(
          intl.formatMessage(errorMessages.HOMEPAGE_NESTING),
          'slug',
        )
      }
      return fieldErrorSchema(intl.formatMessage(messages.createFailed), 'name')
    },
    [intl, messages, slug],
  )
}

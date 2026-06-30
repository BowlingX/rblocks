import { useCallback } from 'react'

import { type MessageDescriptor, useIntl } from 'react-intl'

import { hasGraphQLErrorCode, SlugConflictError } from '#cms/tree-core'
import { ErrorCode } from '#errors'
import { fieldErrorSchema } from '#ui/form/json-form'

export function isSlugConflict(error: unknown) {
  return (
    error instanceof SlugConflictError ||
    hasGraphQLErrorCode(error, ErrorCode.SlugConflict)
  )
}

export interface NodeErrorMessages {
  slugConflict: MessageDescriptor
  createFailed: MessageDescriptor
}

export function useNodeErrorSchema(messages: NodeErrorMessages, slug: string) {
  const intl = useIntl()
  return useCallback(
    (error: unknown) => {
      if (isSlugConflict(error)) {
        return fieldErrorSchema(
          intl.formatMessage(messages.slugConflict, { slug }),
          'slug',
        )
      }
      return fieldErrorSchema(intl.formatMessage(messages.createFailed), 'name')
    },
    [intl, messages, slug],
  )
}

'use client'

import { useIntl } from 'react-intl'

import type { SingleBlockConfig } from '#schema'

import { messages } from './richtext-slash-menu.lang.js'

/** The hint of an empty line at the slash menu; a field of one block has none. */
export function useSlashPlaceholder(
  singleBlock: SingleBlockConfig | null | undefined,
) {
  const intl = useIntl()
  return singleBlock ? null : intl.formatMessage(messages.placeholder)
}

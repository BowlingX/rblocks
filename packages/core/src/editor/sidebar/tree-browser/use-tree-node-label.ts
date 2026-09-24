'use client'

import { useCallback } from 'react'

import { useIntl } from 'react-intl'

import { messages } from './tree-browser.lang.js'

export interface LabelledNode {
  name: string
  slug: string | null
}

/** Row label: trimmed name, else slug, else "Homepage" for the empty root slug, else "Untitled". */
export function useTreeNodeLabel() {
  const intl = useIntl()
  return useCallback(
    (node: LabelledNode) =>
      node.name.trim() ||
      node.slug ||
      intl.formatMessage(
        node.slug === '' ? messages.homepage : messages.untitled,
      ),
    [intl],
  )
}

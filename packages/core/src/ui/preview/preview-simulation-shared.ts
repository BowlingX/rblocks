import type { IntlShape } from 'react-intl'

import { messages } from './preview.lang.js'

export type PreviewSource = 'draft' | 'live'

export interface PreviewVariantItem {
  id: string
  label: string
  /** Formatted schedule range rendered as the option description. */
  schedule?: string
  /** Marks the variant that serves at the simulated date. */
  activeAtDate?: boolean
}

export function sourceLabel(intl: IntlShape, source: PreviewSource) {
  return intl.formatMessage(
    source === 'live' ? messages.sourceLive : messages.sourceDraft,
  )
}

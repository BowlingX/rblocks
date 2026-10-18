import type { IntlConfig } from 'react-intl'

import { diagnostics } from '#observability'

import { DEFAULT_LOCALE } from './locales/index.js'
import { defaultRichTextElements } from './rich-text.js'

export const sharedIntlConfig = {
  defaultLocale: DEFAULT_LOCALE,
  defaultRichTextElements,
  onError: (error) => {
    if (error.code === 'MISSING_TRANSLATION') return
    diagnostics.error(
      { err: error, component: 'intl' },
      'Internationalization failed',
    )
  },
} satisfies Partial<IntlConfig>

import type { IntlConfig } from 'react-intl'

import { DEFAULT_LOCALE } from './locales/index.js'
import { defaultRichTextElements } from './rich-text.js'

export const sharedIntlConfig = {
  defaultLocale: DEFAULT_LOCALE,
  defaultRichTextElements,
  onError: (error) => {
    if (error.code === 'MISSING_TRANSLATION') return
    console.error(error)
  },
} satisfies Partial<IntlConfig>

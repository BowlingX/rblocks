import type { ResolvedIntlConfig } from 'react-intl'

import de from './compiled/de.json' with { type: 'json' }
import en from './compiled/en.json' with { type: 'json' }
import { type SupportedLocale } from './locales.js'

type Messages = ResolvedIntlConfig['messages']

export const messagesByLocale: Record<SupportedLocale, Messages> = {
  en: en as unknown as Messages,
  de: de as unknown as Messages,
}

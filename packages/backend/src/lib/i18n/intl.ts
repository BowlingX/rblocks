import { createIntl, createIntlCache } from 'react-intl'

import { DEFAULT_TIME_ZONE, isValidTimeZone, resolveLocale } from './locales.js'
import { messagesByLocale } from './messages.js'
import { defaultRichTextElements } from './rich-text.js'

const cache = createIntlCache()

export function createServerIntl(
  locale?: string | null,
  timeZone?: string | null,
) {
  const resolved = resolveLocale(locale)
  return createIntl(
    {
      locale: resolved,
      messages: messagesByLocale[resolved],
      timeZone:
        timeZone && isValidTimeZone(timeZone) ? timeZone : DEFAULT_TIME_ZONE,
      defaultRichTextElements,
    },
    cache,
  )
}

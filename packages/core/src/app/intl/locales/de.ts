import { de } from 'date-fns/locale'
import { de as zodDe } from 'zod/locales'

import type { LocaleModule } from './index.js'

import messages from './messages/de.json' with { type: 'json' }

export const deLocaleModule: LocaleModule = {
  locale: 'de',
  dir: 'ltr',
  messages: messages as unknown as LocaleModule['messages'],
  dateFnsLocale: de,
  zodLocale: zodDe(),
}

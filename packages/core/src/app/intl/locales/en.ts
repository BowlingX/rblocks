import { enUS } from 'date-fns/locale'
import { en } from 'zod/locales'

import type { LocaleModule } from './index.js'

import messages from './messages/en.json' with { type: 'json' }

export const enLocaleModule: LocaleModule = {
  locale: 'en',
  dir: 'ltr',
  messages: messages as unknown as LocaleModule['messages'],
  dateFnsLocale: enUS,
  zodLocale: en(),
}

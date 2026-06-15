import { enUS } from 'date-fns/locale'
import { en } from 'zod/locales'

import type { LocaleModule } from './index.js'

export const enLocaleModule: LocaleModule = {
  locale: 'en',
  dir: 'ltr',
  messages: {},
  dateFnsLocale: enUS,
  zodLocale: en(),
}

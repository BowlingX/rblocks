import { createIntl, createIntlCache } from 'react-intl/server'

import type { RegistryFactoryContext } from '#app/registry'

import { sharedIntlConfig } from '../intl-config.js'
import { DEFAULT_LOCALE, type Messages } from '../locales/index.js'

const cache = createIntlCache()

export function defaultLocaleContext(
  messages?: Messages,
): RegistryFactoryContext {
  return {
    intl: createIntl(
      { ...sharedIntlConfig, locale: DEFAULT_LOCALE, messages },
      cache,
    ),
  }
}

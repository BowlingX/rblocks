import type { LoadMessages, Messages } from '@rblocks/core/app/intl'

import en from './compiled/en.json' with { type: 'json' }

/** The compiled English catalog: the server resolves registries with it, the editor falls back to it. */
export const defaultMessages = en as unknown as Messages

export const loadMessages: LoadMessages = async (locale) =>
  locale === 'de'
    ? ((await import('./compiled/de.json')).default as unknown as Messages)
    : defaultMessages

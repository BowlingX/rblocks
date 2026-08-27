import type { AppLocale, LoadMessages } from '@rblocks/core/app/intl'

type Messages = Awaited<ReturnType<LoadMessages>>

/** Locale modules import their catalog statically, so the lib build bundles the JSON. */
const catalogs: Record<AppLocale, () => Promise<Messages>> = {
  en: () => import('#app/intl/locales/en.js').then((m) => m.messages),
  de: () => import('#app/intl/locales/de.js').then((m) => m.messages),
}

/** The app's own catalog on top of whatever the host app loads for that locale. */
export function createLoadMessages(consumer?: LoadMessages): LoadMessages {
  return async (locale) => {
    const [theirs, ours] = await Promise.all([
      consumer?.(locale),
      catalogs[locale](),
    ])
    return { ...theirs, ...ours }
  }
}

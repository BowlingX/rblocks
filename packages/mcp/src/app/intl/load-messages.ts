import type { AppLocale, LoadMessages } from '@rblocks/core/app/intl'

type Messages = Awaited<ReturnType<LoadMessages>>

const catalogs: Record<AppLocale, () => Promise<Messages>> = {
  en: () =>
    import('./messages/en.json', { with: { type: 'json' } }).then(
      (m) => m.default as Messages,
    ),
  de: () =>
    import('./messages/de.json', { with: { type: 'json' } }).then(
      (m) => m.default as Messages,
    ),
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

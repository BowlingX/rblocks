import { type PropsWithChildren, type ReactNode, useState } from 'react'

import { useSession } from '#app/auth/client.jsx'

import type { AppLocale } from './locales/index.js'

import { LanguageProviderBase, type LoadMessages } from './language-provider.js'
import { uiLocaleOf } from './resolve-locale.js'

/** A language chosen outside the account, e.g. the native app's; a null part falls back to the browser's. */
export interface ExternalLanguage {
  locale: AppLocale | null
  timeZone: string | null
}

type Props = PropsWithChildren<{
  loadMessages?: LoadMessages
  fallback?: ReactNode
  /** Followed instead of the signed-in user's language and time zone, and never saved. */
  language?: ExternalLanguage
}>

/**
 * `LanguageProviderBase` following the signed-in user's locale and timezone.
 * An OIDC `ui_locales` parameter in the URL, as the sign-in page of an
 * authorization request gets it, takes precedence without being saved.
 */
export const LanguageProvider = ({
  children,
  loadMessages,
  fallback,
  language,
}: Props) => {
  const { data } = useSession()
  const [uiLocale] = useState(() => uiLocaleOf(window.location.search))
  const user = language ? undefined : data?.user
  return (
    <LanguageProviderBase
      loadMessages={loadMessages}
      locale={language ? language.locale : uiLocale}
      timeZone={language?.timeZone}
      userLocale={user?.locale}
      userTimezone={user?.timezone}
      fallback={fallback}
    >
      {children}
    </LanguageProviderBase>
  )
}

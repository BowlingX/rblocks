import type { PropsWithChildren, ReactNode } from 'react'

import { useSession } from '#app/auth/client.jsx'

import { LanguageProviderBase, type LoadMessages } from './language-provider.js'

type Props = PropsWithChildren<{
  loadMessages?: LoadMessages
  fallback?: ReactNode
}>

/** `LanguageProviderBase` following the signed-in user's locale and timezone. */
export const LanguageProvider = ({
  children,
  loadMessages,
  fallback,
}: Props) => {
  const { data } = useSession()
  return (
    <LanguageProviderBase
      loadMessages={loadMessages}
      userLocale={data?.user.locale}
      userTimezone={data?.user.timezone}
      fallback={fallback}
    >
      {children}
    </LanguageProviderBase>
  )
}

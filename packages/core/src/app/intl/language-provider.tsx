import {
  type ComponentProps,
  createContext,
  type PropsWithChildren,
  type ReactNode,
  startTransition,
  Suspense,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'

import { IntlProvider, type ResolvedIntlConfig } from 'react-intl'
import { z } from 'zod'

import { useSession } from '#app/auth/client.jsx'

import {
  type AppLocale,
  DEFAULT_LOCALE,
  isAppLocale,
  type LocaleModule,
  localeLoaders,
} from './locales/index.js'
import { persistLocale, resolveInitialLocale } from './resolve-locale.js'
import { defaultRichTextElements } from './rich-text.js'

export type LoadMessages = (
  locale: AppLocale,
) => Promise<ResolvedIntlConfig['messages']>

interface LanguageContextValue {
  locale: AppLocale
  dir: LocaleModule['dir']
  timeZone: string
  dateFnsLocale: LocaleModule['dateFnsLocale']
  setLocale: (locale: AppLocale) => void
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

export const useLanguage = () => {
  const value = use(LanguageContext)
  if (!value)
    throw new Error('useLanguage must be used within a LanguageProvider')
  return value
}

interface ActiveLanguage {
  module: LocaleModule
  consumerMessages?: ResolvedIntlConfig['messages']
  failedLocale?: AppLocale
}

const activeLanguageCache = new Map<AppLocale, Promise<ActiveLanguage>>()

function loadActiveLanguage(
  locale: AppLocale,
  loadMessages?: LoadMessages,
): Promise<ActiveLanguage> {
  let promise = activeLanguageCache.get(locale)
  if (!promise) {
    promise = Promise.all([localeLoaders[locale](), loadMessages?.(locale)])
      .then(([module, consumerMessages]) => ({ module, consumerMessages }))
      .catch((error: unknown) => {
        if (locale === DEFAULT_LOCALE) throw error
        return loadActiveLanguage(DEFAULT_LOCALE, loadMessages).then(
          (fallback) => ({ ...fallback, failedLocale: locale }),
        )
      })
    activeLanguageCache.set(locale, promise)
    promise.catch(() => activeLanguageCache.delete(locale))
  }
  return promise
}

function evictLocale(locale: AppLocale) {
  activeLanguageCache.delete(locale)
}

const onIntlError: ComponentProps<typeof IntlProvider>['onError'] = (error) => {
  if (error.code === 'MISSING_TRANSLATION') return
  console.error(error)
}

type LocaleContentProps = PropsWithChildren<{
  locale?: AppLocale
  loadMessages?: LoadMessages
  staticModule?: LocaleModule
  userTimezone?: string | null
  setLocale: (locale: AppLocale) => void
  onLoadFailed?: (locale: AppLocale) => void
}>

let systemTimeZone: string | undefined

function getSystemTimeZone() {
  systemTimeZone ??= Intl.DateTimeFormat().resolvedOptions().timeZone
  return systemTimeZone
}

const LocaleContent = ({
  locale,
  loadMessages,
  staticModule,
  userTimezone,
  setLocale,
  onLoadFailed,
  children,
}: LocaleContentProps) => {
  const { module, consumerMessages, failedLocale } = staticModule
    ? {
        module: staticModule,
        consumerMessages: undefined,
        failedLocale: undefined,
      }
    : use(loadActiveLanguage(locale ?? DEFAULT_LOCALE, loadMessages))

  const timeZone = userTimezone ?? getSystemTimeZone()

  useEffect(() => {
    if (failedLocale) onLoadFailed?.(failedLocale)
  }, [failedLocale, onLoadFailed])

  useEffect(() => {
    document.documentElement.lang = module.locale
    document.documentElement.dir = module.dir
    z.config(module.zodLocale)
  }, [module])

  const value = useMemo<LanguageContextValue>(
    () => ({
      locale: module.locale,
      dir: module.dir,
      timeZone,
      dateFnsLocale: module.dateFnsLocale,
      setLocale,
    }),
    [module, timeZone, setLocale],
  )

  const messages = useMemo(
    () => ({ ...consumerMessages, ...module.messages }),
    [consumerMessages, module],
  )

  return (
    <LanguageContext.Provider value={value}>
      <IntlProvider
        locale={module.locale}
        defaultLocale="en"
        messages={messages}
        timeZone={timeZone}
        defaultRichTextElements={defaultRichTextElements}
        onError={onIntlError}
      >
        {children}
      </IntlProvider>
    </LanguageContext.Provider>
  )
}

type BaseProps = PropsWithChildren<{
  loadMessages?: LoadMessages
  /** Follows an external choice without persisting it, e.g. the locale an MCP host reports. */
  locale?: AppLocale | null
  userLocale?: string | null
  userTimezone?: string | null
  /** Renders synchronously with the given locale module — used by stories and tests. */
  staticModule?: LocaleModule
  /** Shown while the locale module is loading (e.g. an app skeleton). */
  fallback?: ReactNode
}>

export const LanguageProviderBase = ({
  children,
  loadMessages,
  locale,
  userLocale,
  userTimezone,
  staticModule,
  fallback = null,
}: BaseProps) => {
  const [requested, setRequested] = useState<AppLocale | null>(null)

  useEffect(() => {
    setRequested((current) => current ?? resolveInitialLocale())
  }, [])

  useEffect(() => {
    if (!userLocale || !isAppLocale(userLocale)) return
    persistLocale(userLocale)
    startTransition(() => setRequested(userLocale))
  }, [userLocale])

  useEffect(() => {
    if (locale) startTransition(() => setRequested(locale))
  }, [locale])

  const setLocale = useCallback((next: AppLocale) => {
    persistLocale(next)
    startTransition(() => setRequested(next))
  }, [])

  const handleLoadFailed = useCallback((failed: AppLocale) => {
    evictLocale(failed)
    persistLocale(DEFAULT_LOCALE)
    setRequested(DEFAULT_LOCALE)
  }, [])

  if (!staticModule && !requested) return fallback

  return (
    <Suspense fallback={fallback}>
      <LocaleContent
        locale={requested ?? undefined}
        loadMessages={loadMessages}
        staticModule={staticModule}
        userTimezone={userTimezone}
        setLocale={setLocale}
        onLoadFailed={handleLoadFailed}
      >
        {children}
      </LocaleContent>
    </Suspense>
  )
}

type Props = PropsWithChildren<{
  loadMessages?: LoadMessages
  fallback?: ReactNode
}>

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

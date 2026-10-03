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

import { browser } from 'react-dom'
import { IntlProvider, type ResolvedIntlConfig } from 'react-intl'
import * as z from 'zod'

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
}

const activeLanguageCache = new Map<AppLocale, Promise<ActiveLanguage>>()
const failedLocales = new Set<AppLocale>()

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
        failedLocales.add(locale)
        persistLocale(DEFAULT_LOCALE)
        return loadActiveLanguage(DEFAULT_LOCALE, loadMessages)
      })
    activeLanguageCache.set(locale, promise)
    promise.catch(() => activeLanguageCache.delete(locale))
  }
  return promise
}

function evictFailedLocale(locale: AppLocale) {
  if (failedLocales.delete(locale)) activeLanguageCache.delete(locale)
}

const onIntlError: ComponentProps<typeof IntlProvider>['onError'] = (error) => {
  if (error.code === 'MISSING_TRANSLATION') return
  console.error(error)
}

type LocaleContentProps = PropsWithChildren<{
  locale: AppLocale
  loadMessages?: LoadMessages
  staticModule?: LocaleModule
  userTimezone?: string | null
  setLocale: (locale: AppLocale) => void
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
  children,
}: LocaleContentProps) => {
  const { module, consumerMessages } = staticModule
    ? { module: staticModule, consumerMessages: undefined }
    : use(loadActiveLanguage(locale, loadMessages))

  const timeZone = userTimezone ?? getSystemTimeZone()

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
    <LanguageContext value={value}>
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
    </LanguageContext>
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

function requestedLocale(
  locale: AppLocale | null | undefined,
  userLocale: string | null | undefined,
) {
  if (locale) return locale
  if (userLocale && isAppLocale(userLocale)) return userLocale
  return resolveInitialLocale()
}

const LocaleSelection = ({
  children,
  loadMessages,
  locale,
  userLocale,
  userTimezone,
  staticModule,
}: Omit<BaseProps, 'fallback'>) => {
  use(browser())
  const [requested, setChosenLocale] = useState(() =>
    requestedLocale(locale, userLocale),
  )

  useEffect(() => {
    if (!userLocale || !isAppLocale(userLocale)) return
    persistLocale(userLocale)
    startTransition(() => setChosenLocale(userLocale))
  }, [userLocale])

  useEffect(() => {
    if (locale) startTransition(() => setChosenLocale(locale))
  }, [locale])

  const setLocale = useCallback((next: AppLocale) => {
    evictFailedLocale(next)
    persistLocale(next)
    startTransition(() => setChosenLocale(next))
  }, [])

  return (
    <LocaleContent
      locale={requested}
      loadMessages={loadMessages}
      staticModule={staticModule}
      userTimezone={userTimezone}
      setLocale={setLocale}
    >
      {children}
    </LocaleContent>
  )
}

export const LanguageProviderBase = ({
  fallback = null,
  ...props
}: BaseProps) => (
  <Suspense fallback={fallback}>
    <LocaleSelection {...props} />
  </Suspense>
)

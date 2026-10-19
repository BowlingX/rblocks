'use client'

import {
  type PropsWithChildren,
  startTransition,
  useCallback,
  useEffect,
  useOptimistic,
  useSyncExternalStore,
} from 'react'

import { FormattedMessage } from 'react-intl'

import { useAuthClient, useSession } from '#app/auth/client.jsx'
import { ThemeProvider } from '#ui/theme'
import {
  type ColorSchemeName,
  isColorScheme,
  isTheme,
  type ThemeName,
} from '#ui/theme/color-schemes'
import { useToast } from '#ui/toast'
import { readLocalStorage, writeLocalStorage } from '#utils/local-storage.js'
import '#ui/theme/color-schemes/all.css'

export const THEME_KEY = 'rblocks.theme'
export const COLOR_SCHEME_KEY = 'rblocks.color-scheme'

interface Appearance {
  theme: ThemeName | 'system'
  colorScheme: ColorSchemeName
}

const withChange = (current: Appearance, change: Partial<Appearance>) => ({
  ...current,
  ...change,
})

function toAppearance(
  theme: string | null | undefined,
  colorScheme: string | null | undefined,
) {
  return {
    theme: isTheme(theme) ? theme : 'system',
    colorScheme: isColorScheme(colorScheme) ? colorScheme : 'default',
  } satisfies Appearance
}

function subscribeToStorage(onChange: () => void) {
  const controller = new AbortController()
  window.addEventListener('storage', onChange, { signal: controller.signal })
  return () => controller.abort()
}

function storeAppearance(change: Partial<Appearance>) {
  if (change.theme) writeLocalStorage(THEME_KEY, change.theme)
  if (change.colorScheme)
    writeLocalStorage(COLOR_SCHEME_KEY, change.colorScheme)
  window.dispatchEvent(new StorageEvent('storage'))
}

const readStoredTheme = () => readLocalStorage(THEME_KEY)
const readStoredColorScheme = () => readLocalStorage(COLOR_SCHEME_KEY)
const readNothingOnServer = () => null

/** The session's appearance once signed in, else this browser's copy of it, which follows the session. */
function useSavedAppearance() {
  const { data, refetch } = useSession()
  const storedTheme = useSyncExternalStore(
    subscribeToStorage,
    readStoredTheme,
    readNothingOnServer,
  )
  const storedColorScheme = useSyncExternalStore(
    subscribeToStorage,
    readStoredColorScheme,
    readNothingOnServer,
  )
  const signedIn = data != null
  const session = toAppearance(data?.user.theme, data?.user.colorScheme)

  useEffect(() => {
    if (!signedIn) return
    writeLocalStorage(THEME_KEY, session.theme)
    writeLocalStorage(COLOR_SCHEME_KEY, session.colorScheme)
  }, [signedIn, session.theme, session.colorScheme])

  return {
    signedIn,
    refetch,
    saved: signedIn ? session : toAppearance(storedTheme, storedColorScheme),
  }
}

/** `ThemeProvider` following the signed-in user's saved theme and color scheme. */
export function SessionThemeProvider({ children }: PropsWithChildren) {
  const authClient = useAuthClient()
  const toast = useToast()
  const { signedIn, refetch, saved } = useSavedAppearance()
  const [appearance, showAppearance] = useOptimistic(saved, withChange)

  const save = useCallback(
    (change: Partial<Appearance>) =>
      startTransition(async () => {
        showAppearance(change)
        if (!signedIn) return storeAppearance(change)
        const { error } = await authClient.updateUser({
          ...change,
          fetchOptions: { disableSignal: true },
        })
        if (!error) return refetch()
        toast.add({
          type: 'error',
          title: (
            <FormattedMessage defaultMessage="Couldn't save your appearance settings" />
          ),
        })
      }),
    [authClient, signedIn, refetch, showAppearance, toast],
  )

  const onThemeChange = useCallback(
    (next: ThemeName) => save({ theme: next }),
    [save],
  )

  const onColorSchemeChange = useCallback(
    (next: string) => {
      if (isColorScheme(next)) save({ colorScheme: next })
    },
    [save],
  )

  return (
    <ThemeProvider
      theme={appearance.theme}
      colorScheme={appearance.colorScheme}
      onThemeChange={onThemeChange}
      onColorSchemeChange={onColorSchemeChange}
    >
      {children}
    </ThemeProvider>
  )
}

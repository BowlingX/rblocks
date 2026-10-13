'use client'

import {
  type PropsWithChildren,
  useCallback,
  useEffect,
  useState,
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

const NO_PENDING: Partial<Appearance> = {}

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

const readStoredTheme = () => readLocalStorage(THEME_KEY)
const readStoredColorScheme = () => readLocalStorage(COLOR_SCHEME_KEY)
const readNothingOnServer = () => null

/** The session's appearance once signed in, else this browser's copy of it, which follows the session. */
function useSavedAppearance() {
  const { data } = useSession()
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
    saved: signedIn ? session : toAppearance(storedTheme, storedColorScheme),
  }
}

/** `ThemeProvider` following the signed-in user's saved theme and color scheme. */
export function SessionThemeProvider({ children }: PropsWithChildren) {
  const authClient = useAuthClient()
  const toast = useToast()
  const { signedIn, saved } = useSavedAppearance()
  const [pending, setPending] = useState(NO_PENDING)
  const theme = pending.theme ?? saved.theme
  const colorScheme = pending.colorScheme ?? saved.colorScheme

  useEffect(() => {
    setPending(NO_PENDING)
  }, [saved.theme, saved.colorScheme])

  const save = useCallback(
    async (next: Partial<Appearance>) => {
      setPending((current) => ({ ...current, ...next }))
      if (!signedIn) return
      const { error } = await authClient.updateUser(next)
      if (!error) return
      setPending(NO_PENDING)
      toast.add({
        type: 'error',
        title: (
          <FormattedMessage defaultMessage="Couldn't save your appearance settings" />
        ),
      })
    },
    [authClient, signedIn, toast],
  )

  const onThemeChange = useCallback(
    (next: ThemeName) => void save({ theme: next }),
    [save],
  )

  const onColorSchemeChange = useCallback(
    (next: string) => {
      if (isColorScheme(next)) void save({ colorScheme: next })
    },
    [save],
  )

  return (
    <ThemeProvider
      theme={theme}
      colorScheme={colorScheme}
      onThemeChange={onThemeChange}
      onColorSchemeChange={onColorSchemeChange}
    >
      {children}
    </ThemeProvider>
  )
}

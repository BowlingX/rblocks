import { useSyncExternalStore } from 'react'

import { type Appearance, toAppearance } from '#ui/theme/color-schemes'
import { readLocalStorage, writeLocalStorage } from '#utils/local-storage.js'

export const THEME_KEY = 'rblocks.theme'
export const COLOR_SCHEME_KEY = 'rblocks.color-scheme'

function subscribeToStorage(onChange: () => void) {
  const controller = new AbortController()
  window.addEventListener('storage', onChange, { signal: controller.signal })
  return () => controller.abort()
}

/** Saves an appearance change in this browser and tells every reader. */
export function storeAppearance(change: Partial<Appearance>) {
  if (change.theme) writeLocalStorage(THEME_KEY, change.theme)
  if (change.colorScheme)
    writeLocalStorage(COLOR_SCHEME_KEY, change.colorScheme)
  window.dispatchEvent(new StorageEvent('storage'))
}

const readStoredTheme = () => readLocalStorage(THEME_KEY)
const readStoredColorScheme = () => readLocalStorage(COLOR_SCHEME_KEY)
const readNothingOnServer = () => null

/** This browser's copy of the appearance, which follows the session; the defaults on the server. */
export function useStoredAppearance() {
  const theme = useSyncExternalStore(
    subscribeToStorage,
    readStoredTheme,
    readNothingOnServer,
  )
  const colorScheme = useSyncExternalStore(
    subscribeToStorage,
    readStoredColorScheme,
    readNothingOnServer,
  )
  return toAppearance(theme, colorScheme)
}

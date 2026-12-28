import { useSyncExternalStore } from 'react'

import { type Appearance, toAppearance } from '#ui/theme/color-schemes'
import {
  readLocalStorage,
  storeLocally,
  subscribeToLocalStorage,
} from '#utils/local-storage.js'

export const THEME_KEY = 'rblocks.theme'
export const COLOR_SCHEME_KEY = 'rblocks.color-scheme'

/** Saves an appearance change in this browser and tells every reader. */
export function storeAppearance(change: Partial<Appearance>) {
  if (change.theme) storeLocally(THEME_KEY, change.theme)
  if (change.colorScheme) storeLocally(COLOR_SCHEME_KEY, change.colorScheme)
}

const readStoredTheme = () => readLocalStorage(THEME_KEY)
const readStoredColorScheme = () => readLocalStorage(COLOR_SCHEME_KEY)
const readNothingOnServer = () => null

/** This browser's copy of the appearance, which follows the session; the defaults on the server. */
export function useStoredAppearance() {
  const theme = useSyncExternalStore(
    subscribeToLocalStorage,
    readStoredTheme,
    readNothingOnServer,
  )
  const colorScheme = useSyncExternalStore(
    subscribeToLocalStorage,
    readStoredColorScheme,
    readNothingOnServer,
  )
  return toAppearance(theme, colorScheme)
}

'use client'

import { useStoredAppearance } from '#app/theme/stored-appearance.js'
import { ThemeProvider } from '#ui/theme'
import '#ui/theme/color-schemes/all.css'

import { AppSkeleton } from './app-skeleton.js'

/** The app skeleton in this browser's saved appearance, for a page that loads the app itself. */
export function StandaloneAppSkeleton() {
  const { theme, colorScheme } = useStoredAppearance()
  return (
    <ThemeProvider theme={theme} colorScheme={colorScheme}>
      <AppSkeleton />
    </ThemeProvider>
  )
}

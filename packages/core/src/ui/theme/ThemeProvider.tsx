'use client'

import type React from 'react'
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'

import { DirectionProvider } from '@base-ui/react/direction-provider'
import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import { cx } from 'cva'
import { flushSync } from 'react-dom'

import { withViewTransition } from '#utils/view-transition.js'

import styles from './blocks.module.css'

type Theme = 'light' | 'dark' | 'system'
type ColorScheme = 'default' | (string & {})

interface ThemeProviderProps {
  children: React.ReactNode
  /** Controls the theme when set; omit for internal state starting at `system`. */
  theme?: Theme
  /** Observes theme changes, e.g. to persist them or drive a site-wide store. */
  onThemeChange?: (theme: 'light' | 'dark') => void
  direction?: 'ltr' | 'rtl' | 'auto'
  colorScheme?: ColorScheme
  className?: string
}

interface ThemeContextValue {
  theme: Theme
  colorScheme: ColorScheme
  portalContainer: HTMLElement | null
  setTheme: (theme: 'light' | 'dark') => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}

/** Like {@link useTheme}, but returns null outside a ThemeProvider. */
export function useOptionalTheme() {
  return useContext(ThemeContext)
}

const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)'

function subscribeToSchemeChange(onChange: () => void) {
  const media = window.matchMedia(DARK_SCHEME_QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

/**
 * The theme with `system` resolved against the user agent's color-scheme
 * preference. Works without a ThemeProvider, where it follows the user agent.
 */
export function useResolvedColorScheme() {
  const theme = useOptionalTheme()?.theme ?? 'system'
  return useSyncExternalStore(
    subscribeToSchemeChange,
    () => {
      if (theme !== 'system') return theme
      return window.matchMedia(DARK_SCHEME_QUERY).matches ? 'dark' : 'light'
    },
    () => (theme === 'dark' ? 'dark' : 'light'),
  )
}

/**
 * Hook to get the portal container for rendering Base UI portals.
 * The container has the blocks reset and tokens applied.
 *
 * @example
 * const portalContainer = usePortalContainer();
 * <Menu.Portal container={portalContainer}>...</Menu.Portal>
 */
export function usePortalContainer() {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('usePortalContainer must be used within a ThemeProvider')
  }
  return context.portalContainer
}

/**
 * ThemeProvider wraps the blocks editor and provides:
 * - Scoped CSS reset (only affects children)
 * - Design tokens via CSS custom properties
 * - Theme context for light/dark mode
 * - Direction, including Base UI's direction context for RTL behavior
 * - Portal container for Base UI components
 *
 * Color schemes are opt-in. Import the corresponding CSS file
 * (e.g. `@rblocks/core/ui/theme/color-schemes/cobalt.css`) and pass
 * `colorScheme="cobalt"` to activate it.
 */
export function ThemeProvider({
  children,
  theme: controlledTheme,
  onThemeChange,
  colorScheme = 'default',
  direction,
  className,
}: ThemeProviderProps) {
  const [internalTheme, setInternalTheme] = useState<Theme>('system')
  const theme = controlledTheme ?? internalTheme
  const controlled = controlledTheme !== undefined

  const setTheme = useCallback(
    (next: 'light' | 'dark') => {
      withViewTransition(document, () => {
        flushSync(() => {
          if (!controlled) setInternalTheme(next)
          onThemeChange?.(next)
        })
      })
    },
    [controlled, onThemeChange],
  )

  const themeClass = theme === 'system' ? undefined : styles[theme]
  const rootClassName = cx(styles['root'], themeClass, className)
  const dataColorScheme = colorScheme === 'default' ? undefined : colorScheme

  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(
    null,
  )
  const portalRef = useRef<HTMLDivElement | null>(null)

  useIsoLayoutEffect(() => {
    const container = document.createElement('div')
    container.className = rootClassName
    if (direction) {
      container.dir = direction
    }
    if (dataColorScheme) {
      container.dataset['colorScheme'] = dataColorScheme
    }
    document.body.append(container)
    portalRef.current = container
    setPortalContainer(container)

    return () => {
      container.remove()
      portalRef.current = null
    }
  }, [direction])

  useIsoLayoutEffect(() => {
    if (portalRef.current) {
      portalRef.current.className = rootClassName
      if (dataColorScheme) {
        portalRef.current.dataset['colorScheme'] = dataColorScheme
      } else {
        delete portalRef.current.dataset['colorScheme']
      }
    }
  }, [rootClassName, dataColorScheme])

  const content = (
    <div
      dir={direction}
      className={rootClassName}
      data-theme={theme}
      data-color-scheme={dataColorScheme}
    >
      {children}
    </div>
  )

  return (
    <ThemeContext.Provider
      value={useMemo(
        () => ({ theme, colorScheme, portalContainer, setTheme }),
        [theme, colorScheme, portalContainer, setTheme],
      )}
    >
      {direction === 'ltr' || direction === 'rtl' ? (
        <DirectionProvider direction={direction}>{content}</DirectionProvider>
      ) : (
        content
      )}
    </ThemeContext.Provider>
  )
}

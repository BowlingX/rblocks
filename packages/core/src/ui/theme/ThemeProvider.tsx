'use client'

import type React from 'react'
import {
  createContext,
  useCallback,
  use,
  useMemo,
  useState,
  useLayoutEffect,
} from 'react'

import { DirectionProvider } from '@base-ui/react/direction-provider'
import { cx } from 'cva'

import { useMediaQuery } from '#ui/shared/use-media-query.js'
import { withReactViewTransition } from '#utils/view-transition.js'

import type { ThemeName } from './color-schemes/index.js'

import './color-schemes/default.css'
import styles from './blocks.module.css'
import { themeClassName } from './theme-class-name.js'

type Theme = ThemeName | 'system'
type ColorScheme = 'default' | (string & {})

interface ThemeProviderProps {
  children: React.ReactNode
  /** Controls the theme when set; omit for internal state starting at the theme of the surrounding provider, or `system`. */
  theme?: Theme
  /** Observes theme changes, e.g. to persist them or drive a site-wide store. */
  onThemeChange?: (theme: ThemeName) => void
  direction?: 'ltr' | 'rtl' | 'auto'
  /** Controls the color scheme when set; omit for internal state starting at the one of the surrounding provider, or `default`. */
  colorScheme?: ColorScheme
  /** Observes color scheme changes, e.g. to persist them. */
  onColorSchemeChange?: (colorScheme: ColorScheme) => void
  className?: string
}

interface ThemeContextValue {
  theme: Theme
  colorScheme: ColorScheme
  portalContainer: HTMLElement | null
  setTheme: (theme: ThemeName) => void
  setColorScheme: (colorScheme: ColorScheme) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function useTheme() {
  const context = use(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}

/** Like {@link useTheme}, but returns null outside a ThemeProvider. */
export function useOptionalTheme() {
  return use(ThemeContext)
}

/**
 * The theme with `system` resolved against the user agent's color-scheme
 * preference. Works without a ThemeProvider, where it follows the user agent.
 */
export function useResolvedColorScheme() {
  const theme = useOptionalTheme()?.theme ?? 'system'
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)')
  if (theme !== 'system') return theme
  return prefersDark ? 'dark' : 'light'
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
  const context = use(ThemeContext)
  if (!context) {
    throw new Error('usePortalContainer must be used within a ThemeProvider')
  }
  return context.portalContainer
}

function applyRootAttributes(
  element: HTMLElement,
  {
    className,
    direction,
    colorScheme,
  }: {
    className: string
    direction: ThemeProviderProps['direction']
    colorScheme: string | undefined
  },
) {
  element.className = className
  if (direction) {
    element.dir = direction
  } else {
    element.removeAttribute('dir')
  }
  if (colorScheme) {
    element.dataset['colorScheme'] = colorScheme
  } else {
    delete element.dataset['colorScheme']
  }
}

function useControllableValue<Value, Next extends Value>(
  controlledValue: Value | undefined,
  fallbackValue: NoInfer<Value>,
  onChange: ((next: Next) => void) | undefined,
) {
  const [internalValue, setInternalValue] = useState<Value>()
  const controlled = controlledValue !== undefined

  const setValue = useCallback(
    (next: Next) => {
      withReactViewTransition(document, () => {
        if (!controlled) setInternalValue(next)
        onChange?.(next)
      })
    },
    [controlled, onChange],
  )

  return [controlledValue ?? internalValue ?? fallbackValue, setValue] as const
}

/** A container on `document.body` for Base UI portals that mirrors the provider's root class, direction and color scheme. */
function useThemedPortalContainer(
  className: string,
  direction: ThemeProviderProps['direction'],
  colorScheme: string | undefined,
) {
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(
    null,
  )

  useLayoutEffect(() => {
    const container = document.createElement('div')
    document.body.append(container)
    setPortalContainer(container)
    return () => container.remove()
  }, [])

  useLayoutEffect(() => {
    if (!portalContainer) return
    applyRootAttributes(portalContainer, { className, direction, colorScheme })
  }, [portalContainer, className, direction, colorScheme])

  return portalContainer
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
  colorScheme: controlledColorScheme,
  onColorSchemeChange,
  direction,
  className,
}: ThemeProviderProps) {
  const surrounding = useOptionalTheme()
  const [theme, setTheme] = useControllableValue(
    controlledTheme,
    surrounding?.theme ?? 'system',
    onThemeChange,
  )
  const [colorScheme, setColorScheme] = useControllableValue(
    controlledColorScheme,
    surrounding?.colorScheme ?? 'default',
    onColorSchemeChange,
  )

  const themeClass = theme === 'system' ? undefined : themeClassName(theme)
  const rootClassName = cx(styles['root'], themeClass, className)
  const dataColorScheme = colorScheme === 'default' ? undefined : colorScheme

  const portalContainer = useThemedPortalContainer(
    rootClassName,
    direction,
    dataColorScheme,
  )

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
    <ThemeContext
      value={useMemo(
        () => ({
          theme,
          colorScheme,
          portalContainer,
          setTheme,
          setColorScheme,
        }),
        [theme, colorScheme, portalContainer, setTheme, setColorScheme],
      )}
    >
      {direction === 'ltr' || direction === 'rtl' ? (
        <DirectionProvider direction={direction}>{content}</DirectionProvider>
      ) : (
        content
      )}
    </ThemeContext>
  )
}

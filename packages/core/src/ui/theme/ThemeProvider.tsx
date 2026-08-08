'use client'

import type React from 'react'
import { createContext, useContext, useMemo, useRef, useState } from 'react'

import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect'
import { cx } from 'cva'

import styles from './blocks.module.css'

type Theme = 'light' | 'dark' | 'system'
type ColorScheme = 'default' | (string & {})

interface ThemeProviderProps {
  children: React.ReactNode
  theme?: Theme
  direction?: 'ltr' | 'rtl' | 'auto'
  colorScheme?: ColorScheme
  className?: string
}

interface ThemeContextValue {
  theme: Theme
  colorScheme: ColorScheme
  portalContainer: HTMLElement | null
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
 * - Direction
 * - Portal container for Base UI components
 *
 * Color schemes are opt-in. Import the corresponding CSS file
 * (e.g. `@rblocks/core/theme/color-schemes/shadcn.css`) and pass
 * `colorScheme="shadcn"` to activate it.
 */
export function ThemeProvider({
  children,
  theme = 'system',
  colorScheme = 'default',
  direction,
  className,
}: ThemeProviderProps) {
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

  return (
    <ThemeContext.Provider
      value={useMemo(
        () => ({ theme, colorScheme, portalContainer }),
        [theme, colorScheme, portalContainer],
      )}
    >
      <div
        dir={direction}
        className={rootClassName}
        data-theme={theme}
        data-color-scheme={dataColorScheme}
      >
        {children}
      </div>
    </ThemeContext.Provider>
  )
}

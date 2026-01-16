'use client';

import { useIsoLayoutEffect } from '@base-ui/utils/useIsoLayoutEffect';
import clsx from 'clsx';
import type React from 'react';
import { createContext, useContext, useRef, useState } from 'react';
import styles from './blocks.module.css';

type Theme = 'light' | 'dark' | 'system';

interface ThemeProviderProps {
  children: React.ReactNode;
  theme?: Theme;
  className?: string;
}

interface ThemeContextValue {
  theme: Theme;
  portalContainer: HTMLElement | null;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

/**
 * Hook to get the portal container for rendering Base UI portals.
 * The container has the blocks reset and tokens applied.
 *
 * @example
 * const portalContainer = usePortalContainer();
 * <Menu.Portal container={portalContainer}>...</Menu.Portal>
 */
export function usePortalContainer(): HTMLElement | null {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('usePortalContainer must be used within a ThemeProvider');
  }
  return context.portalContainer;
}

/**
 * ThemeProvider wraps the blocks editor and provides:
 * - Scoped CSS reset (only affects children)
 * - Design tokens via CSS custom properties
 * - Theme context for light/dark mode
 * - Portal container for Base UI components
 */
export function ThemeProvider({
  children,
  theme = 'system',
  className,
}: ThemeProviderProps) {
  const themeClass = theme !== 'system' ? styles[theme] : undefined;
  const rootClassName = clsx(styles.root, themeClass, className);

  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(
    null,
  );
  const portalRef = useRef<HTMLDivElement | null>(null);

  useIsoLayoutEffect(() => {
    // Create portal container and append to body
    const container = document.createElement('div');
    container.className = rootClassName;
    container.setAttribute('data-blocks-portal', '');
    document.body.appendChild(container);
    portalRef.current = container;
    setPortalContainer(container);

    return () => {
      document.body.removeChild(container);
      portalRef.current = null;
    };
  }, []);

  // Keep portal container classes in sync
  useIsoLayoutEffect(() => {
    if (portalRef.current) {
      portalRef.current.className = rootClassName;
    }
  }, [rootClassName]);

  return (
    <ThemeContext.Provider value={{ theme, portalContainer }}>
      <div className={rootClassName}>{children}</div>
    </ThemeContext.Provider>
  );
}

'use client';

import { Moon02 } from '@untitledui/icons/Moon02';
import { Stars02 } from '@untitledui/icons/Stars02';
import { Sun } from '@untitledui/icons/Sun';
import clsx from 'clsx';
import { forwardRef } from 'react';
import { Switch } from '../../form/switch';
import IconButton from '../../icon-button';
import styles from './styles.module.css';

interface FloatingBottomBarProps {
  /** Current zoom level (0-100 or percentage) */
  zoom?: number;
  /** Callback when zoom changes */
  onZoomChange?: (zoom: number) => void;
  /** Current theme */
  theme?: 'light' | 'dark';
  /** Callback when theme changes */
  onThemeChange?: (theme: 'light' | 'dark') => void;
  /** Callback when AI button is clicked */
  onAIClick?: () => void;
  /** Whether AI mode is active */
  aiActive?: boolean;
  /** Additional class name */
  className?: string;
}

const FloatingBottomBar = forwardRef<HTMLDivElement, FloatingBottomBarProps>(
  function FloatingBottomBar(
    {
      zoom = 100,
      onZoomChange: _onZoomChange,
      theme = 'light',
      onThemeChange,
      onAIClick,
      aiActive = false,
      className,
    },
    ref,
  ) {
    const handleThemeToggle = (checked: boolean) => {
      onThemeChange?.(checked ? 'dark' : 'light');
    };

    return (
      <div ref={ref} className={clsx(styles.root, className)}>
        <div className={styles.section}>
          <span className={styles.zoomLabel}>{zoom}%</span>
        </div>

        <div className={styles.divider} />

        <div className={styles.section}>
          <Sun className={styles.themeIcon} />
          <Switch
            checked={theme === 'dark'}
            onCheckedChange={handleThemeToggle}
            aria-label="Toggle dark mode"
          />
          <Moon02 className={styles.themeIcon} />
        </div>

        <div className={styles.divider} />

        <div className={styles.section}>
          <IconButton
            aria-label="AI Assistant"
            variant={aiActive ? 'primary' : 'ghost'}
            onClick={onAIClick}
            className={clsx(aiActive && styles.aiActive)}
          >
            <Stars02 />
          </IconButton>
        </div>
      </div>
    );
  },
);

export default FloatingBottomBar;
export { FloatingBottomBar, type FloatingBottomBarProps };

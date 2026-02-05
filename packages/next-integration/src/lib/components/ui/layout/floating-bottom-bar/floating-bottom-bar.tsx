'use client';

import { Cursor04 } from '@untitledui/icons/Cursor04';
import { Hand } from '@untitledui/icons/Hand';
import { Moon02 } from '@untitledui/icons/Moon02';
import { Sun } from '@untitledui/icons/Sun';
import clsx from 'clsx';
import type { ComponentProps, Ref } from 'react';
import { ToggleButton } from '../../toggle-button';
import { ToggleGroup } from '../../toggle-group';
import { Toolbar } from '../../toolbar';
import { ZoomIndicator } from '../../zoom-indicator';
import styles from './styles.module.css';

type Tool = 'select' | 'hand';

interface FloatingBottomBarProps
  extends Pick<
    ComponentProps<typeof ZoomIndicator>,
    'zoom' | 'onZoomIn' | 'onZoomOut' | 'onZoomTo100' | 'onZoomToFit'
  > {
  /** Current tool */
  tool?: Tool;
  /** Callback when tool changes */
  onToolChange?: (tool: Tool) => void;
  /** Whether dark mode is enabled */
  darkMode?: boolean;
  /** Callback when dark mode changes */
  onDarkModeChange?: (darkMode: boolean) => void;
  /** Additional class name */
  className?: string;
  ref?: Ref<HTMLDivElement>;
}

function FloatingBottomBar({
  zoom = 100,
  onZoomIn,
  onZoomOut,
  onZoomTo100,
  onZoomToFit,
  tool = 'select',
  onToolChange,
  darkMode = false,
  onDarkModeChange,
  className,
  ref,
}: FloatingBottomBarProps) {
  const handleToolChange = (value: string[]) => {
    if (value.length > 0) {
      onToolChange?.(value[0] as Tool);
    }
  };

  return (
    <Toolbar.Root
      ref={ref}
      className={clsx(styles.root, className)}
      aria-label="Editor toolbar"
    >
      <ToggleGroup value={[tool]} onValueChange={handleToolChange}>
        <Toolbar.Button
          render={
            <ToggleGroup.Item
              value="select"
              icon={<Cursor04 />}
              aria-label="Select tool"
            />
          }
        />
        <Toolbar.Button
          render={
            <ToggleGroup.Item
              value="hand"
              icon={<Hand />}
              aria-label="Hand tool"
            />
          }
        />
      </ToggleGroup>

      <Toolbar.Separator />

      <ZoomIndicator
        render={<Toolbar.Button />}
        zoom={zoom}
        onZoomIn={onZoomIn}
        onZoomOut={onZoomOut}
        onZoomTo100={onZoomTo100}
        onZoomToFit={onZoomToFit}
      />

      <Toolbar.Separator />

      <Toolbar.Button
        render={
          <ToggleButton
            icon={<Sun />}
            activeIcon={<Moon02 />}
            pressed={darkMode}
            onPressedChange={onDarkModeChange}
            aria-label="Toggle dark mode"
          />
        }
      />
    </Toolbar.Root>
  );
}

export { FloatingBottomBar, type FloatingBottomBarProps };

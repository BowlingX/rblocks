'use client';

import clsx from 'clsx';
import { ChevronDown } from 'lucide-react';
import type { ComponentProps } from 'react';
import { Menu } from '@/lib/components/ui/menu';
import styles from './styles.module.css';

interface ZoomIndicatorProps
  extends Pick<ComponentProps<typeof Menu.Positioner>, 'sideOffset'> {
  /** Current zoom level as a percentage (e.g., 100 for 100%) */
  zoom: number;
  /** Callback when zoom in is selected */
  onZoomIn?: () => void;
  /** Callback when zoom out is selected */
  onZoomOut?: () => void;
  /** Callback when zoom to 100% is selected */
  onZoomTo100?: () => void;
  /** Callback when zoom to fit is selected */
  onZoomToFit?: () => void;
  /** Callback when reset view is selected */
  onResetView?: () => void;
  /** Additional class name */
  className?: string;
  /** Whether the component is disabled */
  disabled?: boolean;
  /** Render prop forwarded to Menu.Trigger for composition (e.g. Toolbar.Button) */
  render?: ComponentProps<typeof Menu.Trigger>['render'];
}

function ZoomIndicator({
  zoom,
  onZoomIn,
  onZoomOut,
  onZoomTo100,
  onZoomToFit,
  onResetView,
  className,
  disabled,
  render,
  sideOffset = 20,
}: ZoomIndicatorProps) {
  return (
    <Menu.Root>
      <Menu.Trigger
        className={clsx(styles.trigger, className)}
        disabled={disabled}
        render={render}
      >
        <span className={styles.zoomValue}>{Math.round(zoom)}%</span>
        <ChevronDown className={styles.icon} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={sideOffset}>
          <Menu.Popup>
            <Menu.Item onClick={onZoomIn} shortcut="⌘+">
              Zoom In
            </Menu.Item>
            <Menu.Item onClick={onZoomOut} shortcut="⌘−">
              Zoom Out
            </Menu.Item>
            <Menu.Separator />
            <Menu.Item onClick={onZoomTo100} shortcut="⌘0">
              Zoom to 100%
            </Menu.Item>
            <Menu.Item onClick={onZoomToFit} shortcut="⌘1">
              Zoom to Fit
            </Menu.Item>
            <Menu.Separator />
            <Menu.Item onClick={onResetView}>Reset View</Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

export { ZoomIndicator, type ZoomIndicatorProps };

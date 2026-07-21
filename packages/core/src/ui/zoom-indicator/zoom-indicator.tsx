'use client'

import type { ComponentProps, ReactNode } from 'react'

import { cx } from 'cva'
import { ChevronDown } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Menu } from '#ui/menu'

import styles from './styles.module.css'
import { messages } from './zoom-indicator.lang.js'

interface ZoomIndicatorProps extends Pick<
  ComponentProps<typeof Menu.Positioner>,
  'sideOffset'
> {
  /** Zoom readout rendered in the trigger, including the unit (e.g., "100%") */
  zoom: ReactNode
  /** Callback when zoom in is selected */
  onZoomIn?: () => void
  /** Callback when zoom out is selected */
  onZoomOut?: () => void
  /** Callback when zoom to 100% is selected */
  onZoomTo100?: () => void
  /** Callback when zoom to fit is selected */
  onZoomToFit?: () => void
  /** Callback when reset view is selected */
  onResetView?: () => void
  /** Additional class name */
  className?: string
  /** Whether the component is disabled */
  disabled?: boolean
  /** Render prop forwarded to Menu.Trigger for composition (e.g. Toolbar.Button) */
  render?: ComponentProps<typeof Menu.Trigger>['render']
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
  const intl = useIntl()
  return (
    <Menu.Root>
      <Menu.Trigger
        className={cx(styles['trigger'], className)}
        disabled={disabled}
        render={render}
      >
        <span className={styles['zoomValue']}>{zoom}</span>
        <ChevronDown className={styles['icon']} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={sideOffset}>
          <Menu.Popup>
            <Menu.Item onClick={onZoomIn} shortcut="⌘+">
              {intl.formatMessage(messages.zoomIn)}
            </Menu.Item>
            <Menu.Item onClick={onZoomOut} shortcut="⌘−">
              {intl.formatMessage(messages.zoomOut)}
            </Menu.Item>
            <Menu.Separator />
            <Menu.Item onClick={onZoomTo100} shortcut="⌘0">
              {intl.formatMessage(messages.zoomTo100)}
            </Menu.Item>
            <Menu.Item onClick={onZoomToFit} shortcut="⌘1">
              {intl.formatMessage(messages.zoomToFit)}
            </Menu.Item>
            <Menu.Separator />
            <Menu.Item onClick={onResetView}>
              {intl.formatMessage(messages.resetView)}
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

export { ZoomIndicator, type ZoomIndicatorProps }

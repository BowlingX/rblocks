'use client'

import { useCallback } from 'react'

import { cx } from 'cva'
import {
  ChevronLeft,
  Ellipsis,
  Maximize,
  Minimize,
  RotateCw,
} from 'lucide-react'
import { useIntl } from 'react-intl'

import { Button } from '#ui/button'
import { TooltipIconButton } from '#ui/icon-button'
import { Menu } from '#ui/menu'
import { ToggleButton } from '#ui/toggle-button'
import { WithTooltip } from '#ui/tooltip'

import { usePreviewStore } from './preview-context.js'
import { messages } from './preview.lang.js'
import {
  SitePreviewMenu,
  type SitePreviewMenuProps,
} from './site-preview-menu.js'
import styles from './styles.module.css'
import { useAnimatedPreviewActions } from './use-animated-preview-actions.js'

export interface PreviewMenuControlsProps {
  /** Shows a back button when provided */
  onBack?: () => void
  /** Optional site launch actions, shared by the toolbar and compact submenu. */
  sitePreview?: SitePreviewMenuProps | null
  className?: string
}

interface ControlActions {
  onBack?: () => void
  sitePreview?: SitePreviewMenuProps | null
  fullscreen: boolean
  reload: () => void
  toggleFullscreen: () => void
}

function ExpandedControls(props: ControlActions) {
  const intl = useIntl()
  return (
    <div className={styles['expandedControls']}>
      {props.onBack && (
        <Button
          variant="ghost"
          size="sm"
          startIcon={<ChevronLeft />}
          onClick={props.onBack}
        >
          {intl.formatMessage(messages.back)}
        </Button>
      )}
      <TooltipIconButton
        label={intl.formatMessage(messages.reload)}
        icon={<RotateCw />}
        onClick={props.reload}
      />
      <WithTooltip
        label={intl.formatMessage(messages.fullscreen)}
        render={
          <ToggleButton
            icon={<Maximize />}
            activeIcon={<Minimize />}
            pressed={props.fullscreen}
            onPressedChange={props.toggleFullscreen}
            aria-label={intl.formatMessage(messages.fullscreen)}
          />
        }
      />
      {props.sitePreview && <SitePreviewMenu {...props.sitePreview} />}
    </div>
  )
}

function CompactControls(props: ControlActions) {
  const intl = useIntl()
  return (
    <div className={styles['compactControls']}>
      <Menu.Root>
        <Menu.IconTrigger
          label={intl.formatMessage({ defaultMessage: 'More actions' })}
        >
          <Ellipsis />
        </Menu.IconTrigger>
        <Menu.Portal>
          <Menu.Positioner align="start">
            <Menu.Popup>
              {props.onBack && (
                <Menu.Item icon={<ChevronLeft />} onClick={props.onBack}>
                  {intl.formatMessage(messages.back)}
                </Menu.Item>
              )}
              <Menu.Item icon={<RotateCw />} onClick={props.reload}>
                {intl.formatMessage(messages.reload)}
              </Menu.Item>
              <Menu.Item
                icon={props.fullscreen ? <Minimize /> : <Maximize />}
                onClick={props.toggleFullscreen}
              >
                {intl.formatMessage(messages.fullscreen)}
              </Menu.Item>
              {props.sitePreview && (
                <>
                  <Menu.Separator />
                  <SitePreviewMenu {...props.sitePreview} submenu />
                </>
              )}
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    </div>
  )
}

/** Back, reload and fullscreen controls for the preview topbar. */
export function MenuControls({
  onBack,
  sitePreview,
  className,
}: PreviewMenuControlsProps) {
  const reload = usePreviewStore((state) => state.reload)
  const fullscreen = usePreviewStore((state) => state.fullscreen)
  const { setFullscreen } = useAnimatedPreviewActions()
  const toggleFullscreen = useCallback(
    () => setFullscreen(!fullscreen),
    [fullscreen, setFullscreen],
  )
  return (
    <div className={cx(styles['menuControls'], className)}>
      <ExpandedControls
        onBack={onBack}
        sitePreview={sitePreview}
        fullscreen={fullscreen}
        reload={reload}
        toggleFullscreen={toggleFullscreen}
      />
      <CompactControls
        onBack={onBack}
        sitePreview={sitePreview}
        fullscreen={fullscreen}
        reload={reload}
        toggleFullscreen={toggleFullscreen}
      />
    </div>
  )
}

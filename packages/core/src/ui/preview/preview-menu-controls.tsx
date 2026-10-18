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

/** Back, reload and fullscreen controls for the preview topbar. */
export function MenuControls({
  onBack,
  sitePreview,
  className,
}: PreviewMenuControlsProps) {
  const intl = useIntl()
  const reload = usePreviewStore((state) => state.reload)
  const fullscreen = usePreviewStore((state) => state.fullscreen)
  const { setFullscreen } = useAnimatedPreviewActions()
  const toggleFullscreen = useCallback(
    () => setFullscreen(!fullscreen),
    [fullscreen, setFullscreen],
  )

  return (
    <div className={cx(styles['menuControls'], className)}>
      <div className={styles['expandedControls']}>
        {onBack && (
          <Button
            variant="ghost"
            size="sm"
            startIcon={<ChevronLeft />}
            onClick={onBack}
          >
            {intl.formatMessage(messages.back)}
          </Button>
        )}
        <TooltipIconButton
          label={intl.formatMessage(messages.reload)}
          icon={<RotateCw />}
          onClick={reload}
        />
        <WithTooltip
          label={intl.formatMessage(messages.fullscreen)}
          render={
            <ToggleButton
              icon={<Maximize />}
              activeIcon={<Minimize />}
              pressed={fullscreen}
              onPressedChange={toggleFullscreen}
              aria-label={intl.formatMessage(messages.fullscreen)}
            />
          }
        />
        {sitePreview && <SitePreviewMenu {...sitePreview} />}
      </div>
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
                {onBack && (
                  <Menu.Item icon={<ChevronLeft />} onClick={onBack}>
                    {intl.formatMessage(messages.back)}
                  </Menu.Item>
                )}
                <Menu.Item icon={<RotateCw />} onClick={reload}>
                  {intl.formatMessage(messages.reload)}
                </Menu.Item>
                <Menu.Item
                  icon={fullscreen ? <Minimize /> : <Maximize />}
                  onClick={toggleFullscreen}
                >
                  {intl.formatMessage(messages.fullscreen)}
                </Menu.Item>
                {sitePreview && (
                  <>
                    <Menu.Separator />
                    <SitePreviewMenu {...sitePreview} submenu />
                  </>
                )}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
    </div>
  )
}

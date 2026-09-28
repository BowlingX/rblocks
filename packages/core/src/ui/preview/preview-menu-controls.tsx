'use client'

import { cx } from 'cva'
import { ChevronLeft, Maximize, Minimize, RotateCw } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Button } from '#ui/button'
import { TooltipIconButton } from '#ui/icon-button'
import { ToggleButton } from '#ui/toggle-button'
import { WithTooltip } from '#ui/tooltip'

import { usePreviewStore } from './preview-context.js'
import { messages } from './preview.lang.js'
import styles from './styles.module.css'
import { useAnimatedPreviewActions } from './use-animated-preview-actions.js'

export interface PreviewMenuControlsProps {
  /** Shows a back button when provided */
  onBack?: () => void
  className?: string
}

/** Back, reload and fullscreen controls for the preview topbar. */
export function MenuControls({ onBack, className }: PreviewMenuControlsProps) {
  const intl = useIntl()
  const reload = usePreviewStore((state) => state.reload)
  const fullscreen = usePreviewStore((state) => state.fullscreen)
  const { setFullscreen } = useAnimatedPreviewActions()

  return (
    <div className={cx(styles['menuControls'], className)}>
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
            onPressedChange={setFullscreen}
            aria-label={intl.formatMessage(messages.fullscreen)}
          />
        }
      />
    </div>
  )
}

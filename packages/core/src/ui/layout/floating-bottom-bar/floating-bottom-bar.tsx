'use client'

import { type ComponentProps, type Ref, useCallback, useMemo } from 'react'

import { cx } from 'cva'
import { Hand, Moon, MousePointer2, Redo2, Sun, Undo2 } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'
import { shortcuts } from '#ui/shortcuts'
import { ToggleButton } from '#ui/toggle-button'
import { ToggleGroup } from '#ui/toggle-group'
import { Toolbar } from '#ui/toolbar'
import { WithTooltip } from '#ui/tooltip'
import { ZoomIndicator } from '#ui/zoom-indicator'

import { messages } from './floating-bottom-bar.lang.js'
import styles from './styles.module.css'

export type Tool = 'select' | 'hand'

interface FloatingBottomBarProps extends Pick<
  ComponentProps<typeof ZoomIndicator>,
  | 'zoom'
  | 'onZoomIn'
  | 'onZoomOut'
  | 'onZoomTo100'
  | 'onZoomToFit'
  | 'onResetView'
> {
  /** Current tool */
  tool?: Tool
  /** Callback when tool changes */
  onToolChange?: (tool: Tool) => void
  /** Whether dark mode is enabled */
  darkMode?: boolean
  /** Callback when dark mode changes */
  onDarkModeChange?: (darkMode: boolean) => void
  /** Whether undo is available */
  canUndo?: boolean
  /** Whether redo is available */
  canRedo?: boolean
  /** Callback when undo is triggered */
  onUndo?: () => void
  /** Callback when redo is triggered */
  onRedo?: () => void
  /** Additional class name */
  className?: string
  ref?: Ref<HTMLDivElement>
}

function FloatingBottomBar({
  zoom = '100%',
  onZoomIn,
  onZoomOut,
  onZoomTo100,
  onZoomToFit,
  onResetView,
  tool = 'select',
  onToolChange,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  darkMode = false,
  onDarkModeChange,
  className,
  ref,
}: FloatingBottomBarProps) {
  const intl = useIntl()
  const handleToolChange = useCallback(
    (value: string[]) => {
      if (value.length > 0) {
        onToolChange?.(value[0] as Tool)
      }
    },
    [onToolChange],
  )

  const toolValue = useMemo(() => [tool], [tool])

  return (
    <Toolbar.Root
      ref={ref}
      className={cx(styles['root'], className)}
      aria-label={intl.formatMessage(messages.editorToolbar)}
      data-blocks-bottom-bar
    >
      <ToggleGroup.Root value={toolValue} onValueChange={handleToolChange}>
        <WithTooltip
          label={intl.formatMessage(shortcuts.selectTool.label)}
          shortcut={shortcuts.selectTool.keys}
          render={
            <Toolbar.Button
              render={
                <ToggleGroup.Item
                  value="select"
                  icon={<MousePointer2 />}
                  aria-label={intl.formatMessage(shortcuts.selectTool.label)}
                />
              }
            />
          }
        />
        <WithTooltip
          label={intl.formatMessage(shortcuts.handTool.label)}
          shortcut={shortcuts.handTool.keys}
          render={
            <Toolbar.Button
              render={
                <ToggleGroup.Item
                  value="hand"
                  icon={<Hand />}
                  aria-label={intl.formatMessage(shortcuts.handTool.label)}
                />
              }
            />
          }
        />
      </ToggleGroup.Root>

      <Toolbar.Separator />

      <WithTooltip
        label={intl.formatMessage(shortcuts.undo.label)}
        shortcut={shortcuts.undo.keys}
        render={
          <Toolbar.Button
            disabled={!canUndo}
            onClick={onUndo}
            render={
              <IconButton
                size="md"
                aria-label={intl.formatMessage(shortcuts.undo.label)}
              >
                <Undo2 />
              </IconButton>
            }
          />
        }
      />
      <WithTooltip
        label={intl.formatMessage(shortcuts.redo.label)}
        shortcut={shortcuts.redo.keys}
        render={
          <Toolbar.Button
            disabled={!canRedo}
            onClick={onRedo}
            render={
              <IconButton
                size="md"
                aria-label={intl.formatMessage(shortcuts.redo.label)}
              >
                <Redo2 />
              </IconButton>
            }
          />
        }
      />

      <Toolbar.Separator />

      <ZoomIndicator
        render={<Toolbar.Button />}
        zoom={zoom}
        onZoomIn={onZoomIn}
        onZoomOut={onZoomOut}
        onZoomTo100={onZoomTo100}
        onZoomToFit={onZoomToFit}
        onResetView={onResetView}
      />

      <Toolbar.Separator />

      <WithTooltip
        label={intl.formatMessage(messages.toggleDarkMode)}
        render={
          <Toolbar.Button
            render={
              <ToggleButton
                icon={<Sun />}
                activeIcon={<Moon />}
                pressed={darkMode}
                onPressedChange={onDarkModeChange}
                aria-label={intl.formatMessage(messages.toggleDarkMode)}
              />
            }
          />
        }
      />
    </Toolbar.Root>
  )
}

export { FloatingBottomBar, type FloatingBottomBarProps }

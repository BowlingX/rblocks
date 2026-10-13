'use client'

import {
  type ComponentProps,
  type ReactElement,
  type Ref,
  useCallback,
  useMemo,
} from 'react'

import { cx } from 'cva'
import { Hand, Moon, MousePointer2, Redo2, Sun, Undo2 } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'
import { type ShortcutDefinition, shortcuts } from '#ui/shortcuts'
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

interface ShortcutButtonProps extends Omit<
  ComponentProps<typeof Toolbar.Button>,
  'children' | 'render'
> {
  shortcut: ShortcutDefinition
  children: (label: string) => ReactElement
}

function ShortcutButton({
  shortcut,
  children,
  ...toolbarButtonProps
}: ShortcutButtonProps) {
  const intl = useIntl()
  const label = intl.formatMessage(shortcut.label)
  return (
    <WithTooltip
      label={label}
      shortcut={shortcut.keys}
      render={
        <Toolbar.Button {...toolbarButtonProps} render={children(label)} />
      }
    />
  )
}

function ToolToggle({
  tool,
  onToolChange,
}: Pick<FloatingBottomBarProps, 'onToolChange'> & { tool: Tool }) {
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
    <ToggleGroup.Root value={toolValue} onValueChange={handleToolChange}>
      <ShortcutButton shortcut={shortcuts.selectTool}>
        {(label) => (
          <ToggleGroup.Item
            value="select"
            icon={<MousePointer2 />}
            aria-label={label}
          />
        )}
      </ShortcutButton>
      <ShortcutButton shortcut={shortcuts.handTool}>
        {(label) => (
          <ToggleGroup.Item value="hand" icon={<Hand />} aria-label={label} />
        )}
      </ShortcutButton>
    </ToggleGroup.Root>
  )
}

function DarkModeToggle({
  darkMode,
  onDarkModeChange,
}: Pick<FloatingBottomBarProps, 'darkMode' | 'onDarkModeChange'>) {
  const intl = useIntl()
  const label = intl.formatMessage(messages.toggleDarkMode)
  return (
    <WithTooltip
      label={label}
      render={
        <Toolbar.Button
          render={
            <ToggleButton
              icon={<Sun />}
              activeIcon={<Moon />}
              pressed={darkMode}
              onPressedChange={onDarkModeChange}
              aria-label={label}
            />
          }
        />
      }
    />
  )
}

function FloatingBottomBar({
  zoom = '100%',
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
  ...zoomActions
}: FloatingBottomBarProps) {
  const intl = useIntl()
  return (
    <Toolbar.Root
      ref={ref}
      className={cx(styles['root'], className)}
      aria-label={intl.formatMessage(messages.editorToolbar)}
      data-blocks-bottom-bar
    >
      <ToolToggle tool={tool} onToolChange={onToolChange} />
      <Toolbar.Separator />
      <ShortcutButton
        shortcut={shortcuts.undo}
        disabled={!canUndo}
        onClick={onUndo}
      >
        {(label) => (
          <IconButton size="md" aria-label={label}>
            <Undo2 />
          </IconButton>
        )}
      </ShortcutButton>
      <ShortcutButton
        shortcut={shortcuts.redo}
        disabled={!canRedo}
        onClick={onRedo}
      >
        {(label) => (
          <IconButton size="md" aria-label={label}>
            <Redo2 />
          </IconButton>
        )}
      </ShortcutButton>
      <Toolbar.Separator />
      <ZoomIndicator render={<Toolbar.Button />} zoom={zoom} {...zoomActions} />
      <Toolbar.Separator />
      <DarkModeToggle darkMode={darkMode} onDarkModeChange={onDarkModeChange} />
    </Toolbar.Root>
  )
}

export { FloatingBottomBar, type FloatingBottomBarProps }

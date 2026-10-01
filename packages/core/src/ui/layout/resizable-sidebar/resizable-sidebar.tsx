'use client'

import { type CSSProperties, type ReactNode, type Ref, useMemo } from 'react'

import { cva, cx } from 'cva'
import { useIntl } from 'react-intl'

import { Panel } from '#ui/panel'
import { useMediaQuery } from '#ui/shared/use-media-query.js'
import { useWindowWidth } from '#ui/shared/use-window-width.js'

import { messages } from './resizable-sidebar.lang.js'
import styles from './styles.module.css'
import { COLLAPSED_WIDTH, useResize } from './use-resize.js'

interface ResizableSidebarProps {
  /** Position of the sidebar */
  position: 'left' | 'right'
  /** Whether the sidebar is open */
  open?: boolean
  /** Callback when open state changes */
  onOpenChange?: (open: boolean) => void
  /** Default width when uncontrolled */
  defaultWidth?: number
  /** Minimum width constraint */
  minWidth?: number
  /** Maximum width constraint */
  maxWidth?: number
  /** Controlled width */
  width?: number
  /** Callback when width changes */
  onWidthChange?: (width: number) => void
  /** Controlled collapsed state */
  collapsed?: boolean
  /** Callback when collapsed state changes */
  onCollapsedChange?: (collapsed: boolean) => void
  /** Header content (title) */
  header?: ReactNode
  /** Header suffix content (e.g., close button) */
  headerSuffix?: ReactNode
  /** Main content */
  children: ReactNode
  /** Accessible title */
  title: string
  /** Additional class name */
  className?: string
  ref?: Ref<HTMLElement>
}

const COMPACT_VIEWPORT = {
  left: '(width <= 440px)',
  right: '(width < 768px)',
} as const

const VIEWPORT_SHARE = 0.3

const SPACING_MD = 12

const OPPOSITE_STRIP = COLLAPSED_WIDTH + SPACING_MD

const wrapper = cva({
  base: styles['wrapper'],
  variants: {
    position: { left: styles['left'], right: styles['right'] },
    open: { true: '', false: styles['closed'] },
    resizing: { true: styles['resizing'], false: '' },
    collapsed: { true: styles['collapsed'], false: '' },
  },
})

interface ResizeHandleProps extends Pick<
  ResizableSidebarProps,
  'position' | 'minWidth' | 'maxWidth'
> {
  handleProps: ReturnType<typeof useResize>['handleProps']
  width: number
}

function ResizeHandle({
  position,
  handleProps,
  minWidth,
  maxWidth,
  width,
}: ResizeHandleProps) {
  const intl = useIntl()
  return (
    <div
      className={cx(styles['handle'], styles[`handle-${position}`])}
      {...handleProps}
      tabIndex={0}
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- custom pointer-driven resize handle; an <input type="range"> would not work here
      role="slider"
      aria-orientation="horizontal"
      aria-label={intl.formatMessage(messages.resize, { position })}
      aria-valuemin={minWidth}
      aria-valuemax={maxWidth}
      aria-valuenow={width}
    />
  )
}

/**
 * Until the user resizes it, takes 30% of the viewport between `minWidth` and
 * `defaultWidth`, and starts collapsed on narrow viewports (left up to 440px,
 * right below 768px). Leaves room for the opposite sidebar's collapsed strip,
 * with the same gap on every side.
 */
function ResizableSidebar({
  position,
  open = true,
  defaultWidth = 280,
  minWidth = 200,
  maxWidth = 400,
  width: controlledWidth,
  onWidthChange,
  collapsed: controlledCollapsed,
  onCollapsedChange,
  header,
  headerSuffix,
  children,
  className,
  ref,
  title,
}: ResizableSidebarProps) {
  const compact = useMediaQuery(COMPACT_VIEWPORT[position])
  const fluidWidth = useWindowWidth(
    (viewport) =>
      Math.round(
        Math.min(defaultWidth, Math.max(minWidth, viewport * VIEWPORT_SHARE)),
      ),
    defaultWidth,
  )
  const fittedMaxWidth = useWindowWidth(
    (viewport) =>
      Math.min(maxWidth, viewport - 2 * SPACING_MD - OPPOSITE_STRIP),
    maxWidth,
  )
  const fittedMinWidth = Math.min(minWidth, fittedMaxWidth)
  const { width, isResizing, isCollapsed, handleProps } = useResize({
    defaultWidth: fluidWidth,
    minWidth: fittedMinWidth,
    maxWidth: fittedMaxWidth,
    width: controlledWidth,
    onWidthChange,
    position,
    collapsed: controlledCollapsed,
    defaultCollapsed: compact,
    onCollapsedChange,
  })

  const wrapperStyle = useMemo(
    () => ({ '--sidebar-width': `${width}px` }) as CSSProperties,
    [width],
  )

  return (
    <div
      className={wrapper({
        position,
        open,
        resizing: isResizing,
        collapsed: isCollapsed,
        class: className,
      })}
      style={wrapperStyle}
      data-position={position}
      data-open={open}
      data-collapsed={isCollapsed || undefined}
    >
      <Panel.Root
        render={<aside aria-label={title} />}
        ref={ref as Ref<HTMLDivElement>}
        className={styles['panel']}
      >
        {header && <Panel.Header title={header} suffix={headerSuffix} />}
        <Panel.Body className={styles['content']}>{children}</Panel.Body>
      </Panel.Root>
      <ResizeHandle
        position={position}
        handleProps={handleProps}
        minWidth={fittedMinWidth}
        maxWidth={fittedMaxWidth}
        width={width}
      />
    </div>
  )
}

export { ResizableSidebar, type ResizableSidebarProps }

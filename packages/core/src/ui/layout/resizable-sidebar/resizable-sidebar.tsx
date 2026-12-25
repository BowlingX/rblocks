'use client'

import { type CSSProperties, type ReactNode, type Ref, useMemo } from 'react'

import { cva } from 'cva'
import { useIntl } from 'react-intl'

import { clamp } from '#ui/canvas/geometry.js'
import { ResizeHandle, useResize } from '#ui/layout/resize'
import { Panel } from '#ui/panel'
import { useMediaQuery } from '#ui/shared/use-media-query.js'
import { useWindowWidth } from '#ui/shared/use-window-width.js'

import { messages } from './resizable-sidebar.lang.js'
import styles from './styles.module.css'

interface ResizableSidebarProps {
  /** Position of the sidebar */
  position: 'left' | 'right'
  /** Whether the sidebar is open */
  open?: boolean
  /** Callback when open state changes */
  onOpenChange?: (open: boolean) => void
  /** Width until resized, shrinking on narrow viewports down to `minWidth` */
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

const COLLAPSED_WIDTH = 12

const VIEWPORT_SHARE = 0.3

const SPACING_MD = 12

export type SidebarSizing = Pick<
  ResizableSidebarProps,
  'width' | 'onWidthChange' | 'collapsed' | 'onCollapsedChange'
>

type FittedResizeOptions = Required<
  Pick<
    ResizableSidebarProps,
    'position' | 'defaultWidth' | 'minWidth' | 'maxWidth'
  >
> &
  SidebarSizing

function useFittedResize({
  position,
  defaultWidth,
  minWidth,
  maxWidth,
  width,
  onWidthChange,
  ...collapsing
}: FittedResizeOptions) {
  const fluidWidth = useWindowWidth(
    (viewport) =>
      Math.round(clamp(viewport * VIEWPORT_SHARE, minWidth, defaultWidth)),
    defaultWidth,
  )
  const fittedMaxWidth = useWindowWidth(
    (viewport) =>
      Math.min(maxWidth, viewport - 3 * SPACING_MD - COLLAPSED_WIDTH),
    maxWidth,
  )
  const fittedMinWidth = Math.min(minWidth, fittedMaxWidth)
  const compact = useMediaQuery(COMPACT_VIEWPORT[position])
  const resize = useResize({
    ...collapsing,
    position,
    size: width,
    onSizeChange: onWidthChange,
    defaultSize: fluidWidth,
    minSize: fittedMinWidth,
    maxSize: fittedMaxWidth,
    collapsedSize: COLLAPSED_WIDTH,
    defaultCollapsed: compact,
  })
  return { ...resize, minSize: fittedMinWidth, maxSize: fittedMaxWidth }
}

const wrapper = cva({
  base: styles['wrapper'],
  variants: {
    position: { left: styles['left'], right: styles['right'] },
    open: { true: '', false: styles['closed'] },
    resizing: { true: styles['resizing'], false: '' },
    collapsed: { true: styles['collapsed'], false: '' },
  },
})

/** Takes 30% of the viewport until resized and starts collapsed on narrow viewports. */
function ResizableSidebar({
  position,
  open = true,
  defaultWidth = 280,
  minWidth = 200,
  maxWidth = 400,
  header,
  headerSuffix,
  children,
  className,
  ref,
  title,
  ...sizing
}: ResizableSidebarProps) {
  const intl = useIntl()
  const { size, isResizing, isCollapsed, handleProps, ...bounds } =
    useFittedResize({ ...sizing, position, defaultWidth, minWidth, maxWidth })

  const wrapperStyle = useMemo(
    () => ({ '--sidebar-width': `${size}` }) as CSSProperties,
    [size],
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
      inert={!open}
    >
      <Panel.Root
        render={<aside aria-label={title} />}
        ref={ref as Ref<HTMLDivElement>}
        className={styles['panel']}
        inert={isCollapsed}
      >
        {header && <Panel.Header title={header} suffix={headerSuffix} />}
        <Panel.Body className={styles['content']}>{children}</Panel.Body>
      </Panel.Root>
      <ResizeHandle
        position={position}
        label={intl.formatMessage(messages.resize, { position })}
        handleProps={handleProps}
        size={size}
        className={styles['handle']}
        {...bounds}
      />
    </div>
  )
}

export { ResizableSidebar, type ResizableSidebarProps }

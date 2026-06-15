'use client'

import { type CSSProperties, type ReactNode, type Ref, useMemo } from 'react'

import { cx } from 'cva'

import { Panel } from '#ui/panel'

import styles from './styles.module.css'
import { useResize } from './use-resize.js'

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
  const { width, isResizing, isCollapsed, handleProps } = useResize({
    defaultWidth,
    minWidth,
    maxWidth,
    width: controlledWidth,
    onWidthChange,
    position,
    collapsed: controlledCollapsed,
    onCollapsedChange,
  })

  const wrapperStyle = useMemo(
    () => ({ '--sidebar-width': `${width}px` }) as CSSProperties,
    [width],
  )

  return (
    <div
      className={cx(
        styles['wrapper'],
        styles[position],
        !open && styles['closed'],
        isResizing && styles['resizing'],
        isCollapsed && styles['collapsed'],
        className,
      )}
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
      <div
        className={cx(styles['handle'], styles[`handle-${position}`])}
        {...handleProps}
        tabIndex={0}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- custom pointer-driven resize handle; an <input type="range"> would not work here
        role="slider"
        aria-orientation="horizontal"
        aria-label={`Resize ${position} sidebar`}
        aria-valuemin={minWidth}
        aria-valuemax={maxWidth}
        aria-valuenow={width}
      />
    </div>
  )
}

export { ResizableSidebar, type ResizableSidebarProps }

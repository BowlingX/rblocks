'use client';

import clsx from 'clsx';
import React, { forwardRef, type ReactNode } from 'react';
import Panel from '../../panel';
import styles from './styles.module.css';
import { useResize } from './use-resize';

interface ResizableSidebarProps {
  /** Position of the sidebar */
  position: 'left' | 'right';
  /** Whether the sidebar is open */
  open?: boolean;
  /** Callback when open state changes */
  onOpenChange?: (open: boolean) => void;
  /** Default width when uncontrolled */
  defaultWidth?: number;
  /** Minimum width constraint */
  minWidth?: number;
  /** Maximum width constraint */
  maxWidth?: number;
  /** Controlled width */
  width?: number;
  /** Callback when width changes */
  onWidthChange?: (width: number) => void;
  /** Controlled collapsed state */
  collapsed?: boolean;
  /** Callback when collapsed state changes */
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Header content (title) */
  header?: ReactNode;
  /** Header suffix content (e.g., close button) */
  headerSuffix?: ReactNode;
  /** Main content */
  children: ReactNode;
  /** Additional class name */
  className?: string;
}

const ResizableSidebar = forwardRef<HTMLElement, ResizableSidebarProps>(
  function ResizableSidebar(
    {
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
    },
    ref,
  ) {
    const { width, isResizing, isCollapsed, handleProps } = useResize({
      defaultWidth,
      minWidth,
      maxWidth,
      width: controlledWidth,
      onWidthChange,
      position,
      collapsed: controlledCollapsed,
      onCollapsedChange,
    });

    return (
      <div
        className={clsx(
          styles.wrapper,
          styles[position],
          !open && styles.closed,
          isResizing && styles.resizing,
          isCollapsed && styles.collapsed,
          className,
        )}
        style={{ '--sidebar-width': `${width}px` } as React.CSSProperties}
        data-position={position}
        data-open={open}
        data-collapsed={isCollapsed || undefined}
      >
        <Panel
          render={<aside />}
          ref={ref as React.Ref<HTMLDivElement>}
          className={styles.panel}
        >
          {header && <Panel.Header title={header} suffix={headerSuffix} />}
          <Panel.Body className={styles.content}>{children}</Panel.Body>
        </Panel>
        <div
          className={clsx(styles.handle, styles[`handle-${position}`])}
          {...handleProps}
          tabIndex={0}
          role="slider"
          aria-orientation="horizontal"
          aria-label={`Resize ${position} sidebar`}
          aria-valuemin={minWidth}
          aria-valuemax={maxWidth}
          aria-valuenow={width}
        />
      </div>
    );
  },
);

export default ResizableSidebar;
export { ResizableSidebar, type ResizableSidebarProps };

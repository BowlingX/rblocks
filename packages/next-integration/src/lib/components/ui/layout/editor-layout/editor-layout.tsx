'use client';

import clsx from 'clsx';
import { forwardRef, type ReactNode } from 'react';
import styles from './styles.module.css';

interface EditorLayoutProps {
  /** Topbar content */
  topbar?: ReactNode;
  /** Left sidebar content */
  leftSidebar?: ReactNode;
  /** Right sidebar content */
  rightSidebar?: ReactNode;
  /** Bottom bar content */
  bottomBar?: ReactNode;
  /** Main canvas/content area */
  children: ReactNode;
  /** Additional class name */
  className?: string;
}

const EditorLayout = forwardRef<HTMLDivElement, EditorLayoutProps>(
  function EditorLayout(
    { topbar, leftSidebar, rightSidebar, bottomBar, children, className },
    ref,
  ) {
    return (
      <div ref={ref} className={clsx(styles.root, className)}>
        {topbar}
        <main className={styles.canvas}>{children}</main>
        {leftSidebar}
        {rightSidebar}
        {bottomBar}
      </div>
    );
  },
);

export default EditorLayout;
export { EditorLayout, type EditorLayoutProps };

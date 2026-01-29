'use client';

import clsx from 'clsx';
import { forwardRef, type ReactNode } from 'react';
import styles from './styles.module.css';

// =============================================================================
// Root - Outer container for the editor layout
// =============================================================================

interface RootProps {
  /** Additional class name */
  className?: string;
  children: ReactNode;
}

const Root = forwardRef<HTMLDivElement, RootProps>(function Root(
  { className, children },
  ref,
) {
  return (
    <div ref={ref} className={clsx(styles.root, className)}>
      {children}
    </div>
  );
});

// =============================================================================
// Main - Main canvas/content area
// =============================================================================

interface MainProps {
  /** Additional class name */
  className?: string;
  children: ReactNode;
}

function Main({ className, children }: MainProps) {
  return <main className={clsx(styles.canvas, className)}>{children}</main>;
}

// =============================================================================
// Compound Component Export
// =============================================================================

export const EditorLayout = {
  Root,
  Main,
};

export type {
  RootProps as EditorLayoutRootProps,
  MainProps as EditorLayoutMainProps,
};

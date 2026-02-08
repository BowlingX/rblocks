'use client';

import clsx from 'clsx';
import type { ReactNode, Ref } from 'react';
import styles from './styles.module.css';

interface RootProps {
  /** Additional class name */
  className?: string;
  children: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

function Root({ className, children, ref }: RootProps) {
  return (
    <div ref={ref} className={clsx(styles.root, className)}>
      {children}
    </div>
  );
}

interface MainProps {
  /** Additional class name */
  className?: string;
  children: ReactNode;
}

function Main({ className, children }: MainProps) {
  return <main className={clsx(styles.canvas, className)}>{children}</main>;
}

export const EditorLayout = {
  Root,
  Main,
};

export type {
  RootProps as EditorLayoutRootProps,
  MainProps as EditorLayoutMainProps,
};

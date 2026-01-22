'use client';

import clsx from 'clsx';
import { forwardRef, type ReactNode } from 'react';
import styles from './styles.module.css';

interface TopbarProps {
  /** Menubar content (left side) */
  menubar?: ReactNode;
  /** Center actions content */
  actions?: ReactNode;
  /** Trailing content (right side) */
  trailing?: ReactNode;
  /** Additional class name */
  className?: string;
}

const Topbar = forwardRef<HTMLElement, TopbarProps>(function Topbar(
  { menubar, actions, trailing, className },
  ref,
) {
  return (
    <header ref={ref} className={clsx(styles.root, className)}>
      <div className={styles.start}>{menubar}</div>
      {actions && <div className={styles.center}>{actions}</div>}
      <div className={styles.end}>{trailing}</div>
    </header>
  );
});

export default Topbar;
export { Topbar, type TopbarProps };

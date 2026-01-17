import clsx from 'clsx';
import type { ComponentProps, ReactNode } from 'react';
import styles from './styles.module.css';

interface PanelProps extends Omit<ComponentProps<'div'>, 'title'> {
  /** The title displayed in the header */
  title: ReactNode;
  /** Optional content to display at the end of the header (e.g., actions, badges) */
  suffix?: ReactNode;
  /** The panel content */
  children: ReactNode;
}

export default function Panel({
  title,
  suffix,
  children,
  className,
  ...rest
}: PanelProps) {
  return (
    <div className={clsx(styles.root, className)} {...rest}>
      <div className={styles.header}>
        <span className={styles.headerTitle}>{title}</span>
        {suffix}
      </div>
      <div className={styles.content}>{children}</div>
    </div>
  );
}

export { Panel };

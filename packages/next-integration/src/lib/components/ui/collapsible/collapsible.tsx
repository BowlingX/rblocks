import { Collapsible as BaseCollapsible } from '@base-ui/react/collapsible';
import { ChevronRight } from '@untitledui/icons/ChevronRight';
import clsx from 'clsx';
import type { ComponentProps, ReactNode } from 'react';
import styles from './styles.module.css';

interface CollapsibleProps
  extends Omit<
    ComponentProps<typeof BaseCollapsible.Root>,
    'children' | 'title'
  > {
  /** The title displayed in the trigger */
  title: ReactNode;
  /** Optional content to display at the end of the trigger (e.g., error icon) */
  suffix?: ReactNode;
  /** The collapsible content */
  children: ReactNode;
}

export default function Collapsible({
  title,
  suffix,
  children,
  defaultOpen,
  disabled,
  className,
  ...rest
}: CollapsibleProps) {
  return (
    <BaseCollapsible.Root
      defaultOpen={defaultOpen}
      disabled={disabled}
      className={clsx(styles.root, className)}
      {...rest}
    >
      <BaseCollapsible.Trigger className={styles.trigger}>
        <ChevronRight className={styles.triggerIcon} />
        <span className={styles.triggerTitle}>
          <span className={styles.triggerTitleText}>{title}</span>
          {suffix}
        </span>
      </BaseCollapsible.Trigger>
      <BaseCollapsible.Panel className={styles.panel}>
        <div className={styles.content}>{children}</div>
      </BaseCollapsible.Panel>
    </BaseCollapsible.Root>
  );
}

export { Collapsible };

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
  /** Optional class name to apply to the content container */
  contentClassName?: string;
  /** Props passed to the trigger element */
  triggerProps?: ComponentProps<typeof BaseCollapsible.Trigger>;
  /** Controlled open state */
  open?: boolean;
  /** Callback when open state changes */
  onOpenChange?: (open: boolean) => void;
}

export default function Collapsible({
  title,
  suffix,
  children,
  defaultOpen,
  open,
  onOpenChange,
  disabled,
  className,
  contentClassName,
  triggerProps,
  ...rest
}: CollapsibleProps) {
  const { className: triggerClassName, ...restTriggerProps } =
    triggerProps || {};
  return (
    <BaseCollapsible.Root
      defaultOpen={defaultOpen}
      open={open}
      onOpenChange={onOpenChange}
      disabled={disabled}
      className={clsx(styles.root, className)}
      {...rest}
    >
      <div className={styles.triggerWrapper}>
        <BaseCollapsible.Trigger
          className={clsx(styles.trigger, triggerClassName)}
          {...restTriggerProps}
        >
          <ChevronRight className={styles.triggerIcon} />
          <span className={styles.triggerTitle}>
            <span className={styles.triggerTitleText}>{title}</span>
          </span>
        </BaseCollapsible.Trigger>
        {suffix && <div className={styles.suffix}>{suffix}</div>}
      </div>
      <BaseCollapsible.Panel className={styles.panel}>
        <div className={clsx(styles.content, contentClassName)}>{children}</div>
      </BaseCollapsible.Panel>
    </BaseCollapsible.Root>
  );
}

export { Collapsible };

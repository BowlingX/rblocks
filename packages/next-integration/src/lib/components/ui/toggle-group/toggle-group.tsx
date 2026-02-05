'use client';

import { Toggle } from '@base-ui/react/toggle';
import { ToggleGroup as BaseToggleGroup } from '@base-ui/react/toggle-group';
import clsx from 'clsx';
import type { ComponentProps, ReactNode } from 'react';
import styles from './styles.module.css';

// ToggleGroup Root
interface ToggleGroupProps
  extends Omit<ComponentProps<typeof BaseToggleGroup>, 'className'> {
  /** Additional class name */
  className?: string;
}

function ToggleGroupRoot({ className, children, ...props }: ToggleGroupProps) {
  return (
    <BaseToggleGroup className={clsx(styles.root, className)} {...props}>
      {children}
    </BaseToggleGroup>
  );
}

// ToggleGroup Item
interface ToggleGroupItemProps
  extends Omit<ComponentProps<typeof Toggle>, 'children' | 'render'> {
  /** Icon to display when not pressed */
  icon: ReactNode;
  /** Icon to display when pressed (defaults to icon if not provided) */
  activeIcon?: ReactNode;
  /** Accessible label for the button */
  'aria-label': string;
  /** Additional class name */
  className?: string;
}

function ToggleGroupItem({
  icon,
  activeIcon,
  className,
  ...props
}: ToggleGroupItemProps) {
  return (
    <Toggle
      className={clsx(styles.item, className)}
      render={(renderProps, state) => (
        <button type="button" {...renderProps}>
          {state.pressed ? (activeIcon ?? icon) : icon}
        </button>
      )}
      {...props}
    />
  );
}

// Compound component export
const ToggleGroup = Object.assign(ToggleGroupRoot, {
  Item: ToggleGroupItem,
});

export { ToggleGroup, type ToggleGroupProps, type ToggleGroupItemProps };

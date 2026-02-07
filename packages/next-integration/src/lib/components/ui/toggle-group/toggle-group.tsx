'use client';

import { ToggleGroup as BaseToggleGroup } from '@base-ui/react/toggle-group';
import clsx from 'clsx';
import type { ComponentProps } from 'react';
import {
  ToggleButton,
  type ToggleButtonProps,
} from '../toggle-button/toggle-button';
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

function ToggleGroupItem({ className, ...props }: ToggleButtonProps) {
  return <ToggleButton className={clsx(styles.item, className)} {...props} />;
}

// Compound component export
const ToggleGroup = Object.assign(ToggleGroupRoot, {
  Item: ToggleGroupItem,
});

export { ToggleGroup, type ToggleGroupProps };

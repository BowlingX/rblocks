import { Switch as BaseSwitch } from '@base-ui/react/switch';
import clsx from 'clsx';
import { type ComponentProps, useId } from 'react';
import styles from './styles.module.css';

interface SwitchProps
  extends Omit<
    ComponentProps<typeof BaseSwitch.Root>,
    'children' | 'className'
  > {
  /** Label to display next to the switch, use if not within `Field` */
  className?: string;
  label?: string;
}

export default function Switch({ label, className, ...rest }: SwitchProps) {
  const labelId = useId();

  if (label) {
    return (
      // biome-ignore lint/a11y/noLabelWithoutControl: Input is within `BaseSwitch.Root`
      <label className={clsx(styles.wrapper, className)}>
        <BaseSwitch.Root
          aria-labelledby={labelId}
          className={styles.root}
          {...rest}
        >
          <BaseSwitch.Thumb className={styles.thumb} />
        </BaseSwitch.Root>
        <span id={labelId} className={styles.labelText}>
          {label}
        </span>
      </label>
    );
  }

  return (
    <div className={clsx(styles.wrapper, className)}>
      <BaseSwitch.Root className={styles.root} {...rest}>
        <BaseSwitch.Thumb className={styles.thumb} />
      </BaseSwitch.Root>
    </div>
  );
}

export { Switch };

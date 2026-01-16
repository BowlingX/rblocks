import { NumberField as BaseNumberField } from '@base-ui/react/number-field';
import { ChevronDown } from '@untitledui/icons/ChevronDown';
import { ChevronUp } from '@untitledui/icons/ChevronUp';
import clsx from 'clsx';
import { type ComponentProps, forwardRef } from 'react';
import styles from './styles.module.css';

interface NumberFieldProps
  extends Omit<ComponentProps<typeof BaseNumberField.Root>, 'children'> {
  /** Placeholder text for the input */
  placeholder?: string;
  /** Whether to show increment/decrement buttons */
  showButtons?: boolean;
}

const NumberField = forwardRef<HTMLInputElement, NumberFieldProps>(
  function NumberField(
    {
      placeholder,
      showButtons = true,
      allowWheelScrub = true,
      className,
      ...rest
    },
    ref,
  ) {
    return (
      <BaseNumberField.Root
        allowWheelScrub={allowWheelScrub}
        className={clsx(styles.root, className)}
        {...rest}
      >
        <BaseNumberField.Group className={styles.group}>
          <BaseNumberField.Input
            ref={ref}
            className={styles.input}
            placeholder={placeholder}
          />
          {showButtons && (
            <div className={styles.buttons}>
              <BaseNumberField.Increment className={styles.button}>
                <ChevronUp className={styles.icon} />
              </BaseNumberField.Increment>
              <BaseNumberField.Decrement className={styles.button}>
                <ChevronDown className={styles.icon} />
              </BaseNumberField.Decrement>
            </div>
          )}
        </BaseNumberField.Group>
      </BaseNumberField.Root>
    );
  },
);

export default NumberField;
export { NumberField };

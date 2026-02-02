import { Button as BaseButton } from '@base-ui/react/button';
import clsx from 'clsx';
import type { ComponentProps, ReactNode, Ref } from 'react';
import styles from './styles.module.css';

type ButtonVariant = 'primary' | 'secondary' | 'ghost';
type ButtonSize = 'sm' | 'md';

interface ButtonProps extends ComponentProps<typeof BaseButton> {
  /** Visual style variant */
  variant?: ButtonVariant;
  /** Size of the button */
  size?: ButtonSize;
  /** Icon to display before the label */
  startIcon?: ReactNode;
  /** Icon to display after the label */
  endIcon?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

function Button({
  variant = 'secondary',
  size = 'md',
  startIcon,
  endIcon,
  disabled,
  className,
  children,
  ref,
  ...rest
}: ButtonProps) {
  return (
    <BaseButton
      ref={ref}
      disabled={disabled}
      className={clsx(styles.root, styles[variant], styles[size], className)}
      {...rest}
    >
      {startIcon && <span className={styles.icon}>{startIcon}</span>}
      {children}
      {endIcon && <span className={styles.icon}>{endIcon}</span>}
    </BaseButton>
  );
}

export default Button;
export { Button, type ButtonProps, type ButtonVariant, type ButtonSize };

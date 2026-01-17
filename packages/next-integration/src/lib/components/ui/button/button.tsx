import { Button as BaseButton } from '@base-ui/react/button';
import clsx from 'clsx';
import { type ComponentProps, forwardRef, type ReactNode } from 'react';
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
  /** If true, renders as icon-only button (square) */
  iconOnly?: boolean;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'secondary',
    size = 'md',
    startIcon,
    endIcon,
    iconOnly = false,
    disabled,
    className,
    children,
    ...rest
  },
  ref,
) {
  return (
    <BaseButton
      ref={ref}
      disabled={disabled}
      className={clsx(
        styles.root,
        styles[variant],
        styles[size],
        iconOnly && styles.iconOnly,
        className,
      )}
      {...rest}
    >
      {startIcon && <span className={styles.icon}>{startIcon}</span>}
      {children}
      {endIcon && <span className={styles.icon}>{endIcon}</span>}
    </BaseButton>
  );
});

export default Button;
export { Button, type ButtonProps, type ButtonVariant, type ButtonSize };

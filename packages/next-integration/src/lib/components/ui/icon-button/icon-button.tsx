import { Button as BaseButton } from '@base-ui/react/button';
import clsx from 'clsx';
import { type ComponentProps, forwardRef, type ReactElement } from 'react';
import styles from './styles.module.css';

type IconButtonVariant = 'primary' | 'secondary' | 'ghost';
type IconButtonSize = 'sm' | 'md';

interface IconButtonProps extends ComponentProps<typeof BaseButton> {
  /** Visual style variant */
  variant?: IconButtonVariant;
  /** Size of the button */
  size?: IconButtonSize;
  /** The icon to render */
  children: ReactElement;
  /** Accessible label for the button */
  'aria-label': string;
}

const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  function IconButton(
    { variant = 'ghost', size = 'sm', disabled, className, children, ...rest },
    ref,
  ) {
    return (
      <BaseButton
        ref={ref}
        disabled={disabled}
        className={clsx(styles.root, styles[variant], styles[size], className)}
        {...rest}
      >
        <span className={styles.icon}>{children}</span>
      </BaseButton>
    );
  },
);

export default IconButton;
export {
  IconButton,
  type IconButtonProps,
  type IconButtonVariant,
  type IconButtonSize,
};

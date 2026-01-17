import clsx from 'clsx';
import { type ComponentProps, forwardRef } from 'react';
import { Button } from '../button/button';
import styles from './styles.module.css';

interface IconButtonProps
  extends Omit<ComponentProps<typeof Button>, 'startIcon' | 'endIcon'> {
  'aria-label': string;
}

/**
 * Icon-only button component.
 * Wrapper around Button with square sizing and required aria-label.
 *
 */
const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  function IconButton(
    { variant = 'ghost', size = 'sm', className, children, ...rest },
    ref,
  ) {
    return (
      <Button
        ref={ref}
        variant={variant}
        size={size}
        className={clsx(styles.root, styles[size], className)}
        startIcon={children}
        {...rest}
      />
    );
  },
);

export default IconButton;
export { IconButton, type IconButtonProps };

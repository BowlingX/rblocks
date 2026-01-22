'use client';

import { Avatar as BaseAvatar } from '@base-ui/react/avatar';
import clsx from 'clsx';
import { type ComponentProps, forwardRef } from 'react';
import styles from './styles.module.css';

type AvatarSize = 'sm' | 'md' | 'lg';

interface AvatarProps
  extends Omit<ComponentProps<typeof BaseAvatar.Root>, 'children'> {
  /** Image source URL */
  src?: string;
  /** Alt text for the image */
  alt?: string;
  /** Fallback text (initials) when image fails to load */
  fallback?: string;
  /** Size of the avatar */
  size?: AvatarSize;
}

const Avatar = forwardRef<HTMLSpanElement, AvatarProps>(function Avatar(
  { src, alt, fallback, size = 'md', className, ...rest },
  ref,
) {
  return (
    <BaseAvatar.Root
      ref={ref}
      className={clsx(styles.root, styles[size], className)}
      {...rest}
    >
      {src && <BaseAvatar.Image src={src} alt={alt} className={styles.image} />}
      <BaseAvatar.Fallback className={styles.fallback}>
        {fallback || alt?.charAt(0).toUpperCase() || '?'}
      </BaseAvatar.Fallback>
    </BaseAvatar.Root>
  );
});

export default Avatar;
export { Avatar, type AvatarProps, type AvatarSize };

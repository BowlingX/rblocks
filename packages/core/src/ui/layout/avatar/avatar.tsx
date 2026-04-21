'use client'

import type { ComponentProps, Ref } from 'react'

import { Avatar as BaseAvatar } from '@base-ui/react/avatar'
import { clsx } from 'clsx'

import styles from './styles.module.css'

type AvatarSize = 'sm' | 'md' | 'lg'

interface AvatarProps extends Omit<
  ComponentProps<typeof BaseAvatar.Root>,
  'children'
> {
  /** Image source URL */
  src?: string
  /** Alt text for the image */
  alt?: string
  /** Fallback text (initials) when image fails to load */
  fallback?: string
  /** Size of the avatar */
  size?: AvatarSize
  ref?: Ref<HTMLSpanElement>
}

function Avatar({
  src,
  alt,
  fallback,
  size = 'md',
  className,
  ref,
  ...rest
}: AvatarProps) {
  return (
    <BaseAvatar.Root
      ref={ref}
      className={clsx(styles['root'], styles[size], className)}
      {...rest}
    >
      {src && (
        <BaseAvatar.Image src={src} alt={alt} className={styles['image']} />
      )}
      <BaseAvatar.Fallback className={styles['fallback']}>
        {fallback || alt?.charAt(0).toUpperCase() || '?'}
      </BaseAvatar.Fallback>
    </BaseAvatar.Root>
  )
}

export { Avatar, type AvatarProps, type AvatarSize }

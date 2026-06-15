'use client'

import type { ComponentProps, Ref } from 'react'

import { Avatar as BaseAvatar } from '@base-ui/react/avatar'
import { cva, cx, type VariantProps } from 'cva'

import styles from './styles.module.css'

const avatar = cva({
  base: styles['root'],
  variants: {
    size: {
      sm: styles['sm'],
      md: styles['md'],
      lg: styles['lg'],
    },
  },
  defaultVariants: { size: 'md' },
})

type AvatarVariants = VariantProps<typeof avatar>

interface AvatarProps
  extends
    Omit<ComponentProps<typeof BaseAvatar.Root>, 'children'>,
    AvatarVariants {
  /** Image source URL */
  src?: string
  /** Alt text for the image */
  alt?: string
  /** Fallback text (initials) when image fails to load */
  fallback?: string
  ref?: Ref<HTMLSpanElement>
}

function Avatar({
  src,
  alt,
  fallback,
  size,
  className,
  ref,
  ...rest
}: AvatarProps) {
  return (
    <BaseAvatar.Root
      ref={ref}
      className={cx(avatar({ size }), className)}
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

export { Avatar, type AvatarProps }

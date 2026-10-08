'use client'

import type { ComponentProps, ReactNode, Ref } from 'react'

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
      xl: styles['xl'],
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
  /** Small decorative marker pinned to the lower corner, e.g. a bot glyph */
  badge?: ReactNode
  ref?: Ref<HTMLSpanElement>
}

function Avatar({
  src,
  alt,
  fallback,
  size,
  badge,
  className,
  ref,
  ...rest
}: AvatarProps) {
  const root = (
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
  if (!badge) return root
  return (
    <span className={styles['badged']}>
      {root}
      <span className={styles['badge']} aria-hidden="true">
        {badge}
      </span>
    </span>
  )
}

export { Avatar, type AvatarProps }

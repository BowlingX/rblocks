'use client'

import type { ComponentProps } from 'react'

import { cx } from 'cva'

import { inlineRow } from '#ui/shared/inline-row.js'

import { Avatar } from '../avatar/avatar.js'
import styles from './styles.module.css'

interface UserProfileLike {
  name?: string | null
  image?: string | null
}

interface UserBadgeProps {
  /** Resolved user profile. Falls back to `fallbackLabel` when absent. */
  user?: UserProfileLike | null
  /** Shown when the user can't be resolved (e.g. a raw id). */
  fallbackLabel?: string | null
  /** Muted second line under the name, e.g. the email address. */
  secondary?: string | null
  /** Avatar size. */
  size?: ComponentProps<typeof Avatar>['size']
  className?: string
}

/** Avatar paired with a referenced user's display name, with graceful fallback. */
export function UserBadge({
  user,
  fallbackLabel,
  secondary,
  size,
  className,
}: UserBadgeProps) {
  const label = user?.name ?? fallbackLabel ?? ''
  if (!label) return null
  return (
    <span className={cx(inlineRow(), className)}>
      <Avatar
        src={user?.image ?? undefined}
        alt={label}
        size={size ?? (secondary ? 'md' : 'sm')}
      />
      <span className={styles['text']}>
        <span className={styles['name']}>{label}</span>
        {secondary ? (
          <span className={styles['secondary']}>{secondary}</span>
        ) : null}
      </span>
    </span>
  )
}

export type { UserBadgeProps }

'use client'

import {
  type ComponentProps,
  type CSSProperties,
  memo,
  type ReactNode,
  useMemo,
} from 'react'

import { cx } from 'cva'

import { Avatar } from '#ui/avatar'
import { Tooltip } from '#ui/tooltip'

import styles from './styles.module.css'

interface AvatarStackItem {
  /** Stable identity used as the React key */
  id: string | number
  /** Display name, shown as tooltip and used for the fallback initial */
  name: string
  /** Ring accent color, e.g. the user's collaboration color */
  color?: string
  /** Avatar image URL */
  src?: string
  /** Small marker pinned to the avatar's lower corner, e.g. a bot glyph */
  badge?: ReactNode
}

interface AvatarStackProps {
  /** Items to display in order; the first `max` render as avatars */
  items: AvatarStackItem[]
  /** Maximum avatars shown before collapsing the rest into a +N chip */
  max?: number
  /** Avatar size */
  size?: ComponentProps<typeof Avatar>['size']
  /** Accessible label for the list */
  label?: string
  /** Additional class name */
  className?: string
}

const TRIGGER_PROPS = { className: styles['trigger'] }

interface StackedAvatarProps {
  item: AvatarStackItem
  size: AvatarStackProps['size']
}

const StackedAvatar = memo(function StackedAvatar({
  item,
  size,
}: StackedAvatarProps) {
  const style = useMemo(
    () => ({ '--blocks-collab-color': item.color }) as CSSProperties,
    [item.color],
  )
  // The trigger's only visible content is an image or an initial, so it needs
  // an explicit name — the tooltip supplies one on hover, not to assistive tech.
  const triggerProps = useMemo(
    () => ({ ...TRIGGER_PROPS, 'aria-label': item.name }),
    [item.name],
  )
  const avatar = (
    <Avatar
      size={size}
      src={item.src}
      alt={item.name}
      className={styles['avatar']}
      style={style}
    />
  )
  return (
    <Tooltip
      trigger={
        item.badge ? (
          <span className={styles['badged']}>
            {avatar}
            <span className={styles['badge']} aria-hidden="true">
              {item.badge}
            </span>
          </span>
        ) : (
          avatar
        )
      }
      triggerProps={triggerProps}
    >
      <span className={styles['tooltipText']}>{item.name}</span>
    </Tooltip>
  )
})

/**
 * Overlapping stack of user avatars with per-user accent rings and a +N
 * overflow chip, as known from collaborative editors.
 */
export const AvatarStack = memo(function AvatarStack({
  items,
  max = 3,
  size = 'sm',
  label,
  className,
}: AvatarStackProps) {
  if (items.length === 0) return null
  const visible = items.slice(0, max)
  const overflow = items.slice(max)
  return (
    <ul aria-label={label} className={cx(styles['root'], className)}>
      {visible.map((item) => (
        <li key={item.id} className={styles['item']}>
          <StackedAvatar item={item} size={size} />
        </li>
      ))}
      {overflow.length > 0 && (
        <li className={styles['item']}>
          <Tooltip
            trigger={
              <Avatar
                size={size}
                fallback={`+${overflow.length}`}
                className={styles['overflowChip']}
              />
            }
            triggerProps={TRIGGER_PROPS}
          >
            {overflow.map((item) => item.name).join(', ')}
          </Tooltip>
        </li>
      )}
    </ul>
  )
})

export type { AvatarStackItem, AvatarStackProps }

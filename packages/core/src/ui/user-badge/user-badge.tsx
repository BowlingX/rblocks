'use client'

import type { ComponentProps } from 'react'

import { cx } from 'cva'
import { type IntlShape, useIntl } from 'react-intl'

import { inlineRow } from '#ui/shared/inline-row.js'
import { Text } from '#ui/text'
import { VisuallyHidden } from '#ui/visually-hidden'

import { Avatar } from '../avatar/avatar.js'
import { BOT_BADGE } from './bot-actor.js'
import { machineClientName } from './machine-client-name.js'
import styles from './styles.module.css'
import { messages } from './user-badge.lang.js'

interface UserProfileLike {
  name?: string | null
  image?: string | null
  /** `machine` marks an OAuth machine client acting as itself. */
  kind?: 'user' | 'machine' | null
}

interface UserBadgeProps {
  /** Resolved user profile. Falls back to `fallbackLabel` when absent. */
  user?: UserProfileLike | null
  /** Shown when the user can't be resolved (e.g. a raw id). */
  fallbackLabel?: string | null
  /** Muted second line under the name, e.g. the email address. */
  secondary?: string | null
  /** OAuth client the user acted through; shown as the second line when `secondary` is empty. */
  via?: string | null
  /** Avatar size. */
  size?: ComponentProps<typeof Avatar>['size']
  className?: string
}

interface BadgeTextProps {
  label: string
  machine: boolean
  second: string | null
}

function BadgeText({ label, machine, second }: BadgeTextProps) {
  const intl = useIntl()
  return (
    <span className={styles['text']}>
      <Text render={<span />} size="sm" leading="tight" truncate>
        {label}
        {machine ? (
          <VisuallyHidden>
            {intl.formatMessage(messages.machine)}
          </VisuallyHidden>
        ) : null}
      </Text>
      {second ? (
        <Text
          render={<span />}
          variant="secondary"
          size="sm"
          leading="tight"
          truncate
        >
          {second}
        </Text>
      ) : null}
    </span>
  )
}

function secondLine(
  secondary: string | null | undefined,
  via: string | null | undefined,
  intl: IntlShape,
) {
  if (secondary) return secondary
  return via ? intl.formatMessage(messages.via, { client: via }) : null
}

/** Avatar paired with a referenced user's display name, with graceful fallback. */
export function UserBadge({
  user,
  fallbackLabel,
  secondary,
  via,
  size,
  className,
}: UserBadgeProps) {
  const intl = useIntl()
  const label = user?.name ?? fallbackLabel ?? ''
  if (!label) return null
  const machine = user?.kind === 'machine'
  const badged = machine || Boolean(via)
  const second = secondLine(secondary, via, intl)
  const title = machine ? machineClientName(intl, label) : undefined
  return (
    <span
      className={cx(inlineRow(), badged && styles['badged'], className)}
      title={title}
    >
      <Avatar
        src={user?.image ?? undefined}
        alt={label}
        size={size ?? (secondary ? 'md' : 'sm')}
        badge={badged ? BOT_BADGE : undefined}
      />
      <BadgeText label={label} machine={machine} second={second} />
    </span>
  )
}

export type { UserBadgeProps }

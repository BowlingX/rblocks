'use client'

import {
  type ComponentProps,
  type KeyboardEvent,
  memo,
  useCallback,
} from 'react'

import { Popover } from '@base-ui/react/popover'
import { cx } from 'cva'

import { Chip } from '#ui/form/chip'
import {
  fieldChips,
  fieldPlaceholderClass,
  fieldValue,
  fieldValueTextClass,
} from '#ui/form/field-trigger.js'

import styles from './styles.module.css'

export type KeyDownHandler = (event: KeyboardEvent<HTMLElement>) => void

export type TriggerProps = Pick<
  ComponentProps<typeof Popover.Trigger>,
  'id' | 'disabled' | 'aria-labelledby' | 'aria-describedby'
>

const TreeSelectChip = memo(function TreeSelectChip({
  nodeId,
  label,
  removeLabel,
  onRemove,
}: {
  nodeId: string
  label: string
  removeLabel: string
  onRemove?: (nodeId: string) => void
}) {
  const handleRemove = useCallback(() => onRemove?.(nodeId), [onRemove, nodeId])
  return (
    <Chip
      removeLabel={`${removeLabel} ${label}`}
      onRemove={onRemove ? handleRemove : undefined}
    >
      {label}
    </Chip>
  )
})

interface ValueTriggerProps extends TriggerProps {
  placeholderText: string
  onKeyDown: KeyDownHandler
}

export function SingleValueTrigger({
  placeholderText,
  singleLabel,
  onKeyDown,
  ...triggerProps
}: ValueTriggerProps & { singleLabel: string | null }) {
  return (
    <Popover.Trigger
      {...triggerProps}
      aria-label={placeholderText}
      className={fieldValue({ single: true })}
      onKeyDown={onKeyDown}
    >
      <span
        className={cx(
          fieldValueTextClass,
          singleLabel === null && fieldPlaceholderClass,
        )}
      >
        {singleLabel ?? placeholderText}
      </span>
    </Popover.Trigger>
  )
}

export function MultiValueTrigger({
  placeholderText,
  selectedIds,
  removeLabel,
  resolveLabel,
  onRemove,
  onKeyDown,
  ...triggerProps
}: ValueTriggerProps & {
  selectedIds: string[]
  removeLabel: string
  resolveLabel: (nodeId: string) => string
  onRemove?: (nodeId: string) => void
}) {
  return (
    <>
      <div
        className={fieldChips({
          class: styles['chipsArea'],
          withChips: selectedIds.length > 0,
        })}
      >
        {selectedIds.map((nodeId) => (
          <TreeSelectChip
            key={nodeId}
            nodeId={nodeId}
            label={resolveLabel(nodeId)}
            removeLabel={removeLabel}
            onRemove={onRemove}
          />
        ))}
      </div>
      <Popover.Trigger
        {...triggerProps}
        aria-label={placeholderText}
        className={fieldValue({ class: styles['overlayTrigger'] })}
        onKeyDown={onKeyDown}
      >
        {selectedIds.length === 0 ? (
          <span className={cx(fieldValueTextClass, fieldPlaceholderClass)}>
            {placeholderText}
          </span>
        ) : null}
      </Popover.Trigger>
    </>
  )
}

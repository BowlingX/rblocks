'use client'

import { type KeyboardEvent, memo, useCallback } from 'react'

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

interface ValueTriggerProps {
  id?: string
  disabled?: boolean
  placeholderText: string
  onKeyDown: KeyDownHandler
}

export function SingleValueTrigger({
  id,
  disabled,
  placeholderText,
  singleLabel,
  onKeyDown,
}: ValueTriggerProps & { singleLabel: string | null }) {
  return (
    <Popover.Trigger
      id={id}
      disabled={disabled}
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
  id,
  disabled,
  placeholderText,
  selectedIds,
  removeLabel,
  resolveLabel,
  onRemove,
  onKeyDown,
}: ValueTriggerProps & {
  selectedIds: string[]
  removeLabel: string
  resolveLabel: (nodeId: string) => string
  onRemove?: (nodeId: string) => void
}) {
  return (
    <>
      <div className={fieldChips({ class: styles['chipsArea'] })}>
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
        id={id}
        disabled={disabled}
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

'use client'

import {
  type ComponentProps,
  type KeyboardEvent,
  type Ref,
  type RefObject,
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
type ChipKeyDownHandler = (
  event: KeyboardEvent<HTMLElement>,
  index: number,
) => void

export type TriggerProps = Pick<
  ComponentProps<typeof Popover.Trigger>,
  'id' | 'disabled' | 'aria-labelledby' | 'aria-describedby'
>

const TreeSelectChip = memo(function TreeSelectChip({
  nodeId,
  index,
  label,
  removeLabel,
  onRemove,
  onKeyDown,
}: {
  nodeId: string
  index: number
  label: string
  removeLabel: string
  onRemove?: (nodeId: string) => void
  onKeyDown: ChipKeyDownHandler
}) {
  const handleRemove = useCallback(() => onRemove?.(nodeId), [onRemove, nodeId])
  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLElement>) => onKeyDown(event, index),
    [onKeyDown, index],
  )
  return (
    <Chip
      tabIndex={-1}
      removeLabel={`${removeLabel} ${label}`}
      onRemove={onRemove ? handleRemove : undefined}
      onKeyDown={handleKeyDown}
    >
      {label}
    </Chip>
  )
})

interface ValueTriggerProps extends TriggerProps {
  placeholderText: string
  onKeyDown: KeyDownHandler
  ref: Ref<HTMLButtonElement>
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
  onChipKeyDown,
  onKeyDown,
  chipsRef,
  ...triggerProps
}: ValueTriggerProps & {
  selectedIds: string[]
  removeLabel: string
  resolveLabel: (nodeId: string) => string
  onRemove?: (nodeId: string) => void
  onChipKeyDown: ChipKeyDownHandler
  chipsRef: RefObject<HTMLDivElement | null>
}) {
  return (
    <>
      <div
        ref={chipsRef}
        role={selectedIds.length > 0 ? 'toolbar' : undefined}
        className={fieldChips({
          class: styles['chipsArea'],
          withChips: selectedIds.length > 0,
        })}
      >
        {selectedIds.map((nodeId, index) => (
          <TreeSelectChip
            key={nodeId}
            nodeId={nodeId}
            index={index}
            label={resolveLabel(nodeId)}
            removeLabel={removeLabel}
            onRemove={onRemove}
            onKeyDown={onChipKeyDown}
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

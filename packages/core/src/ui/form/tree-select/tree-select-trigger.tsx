'use client'

import { type KeyboardEvent, type Ref, memo, useCallback } from 'react'

import { Popover } from '@base-ui/react/popover'
import { cx } from 'cva'
import { ChevronDown, X } from 'lucide-react'

import { Chip } from '#ui/form/chip'
import {
  fieldChips,
  fieldClear,
  fieldIcon,
  fieldPlaceholderClass,
  fieldRoot,
  fieldTrigger,
  fieldValue,
  fieldValueTextClass,
} from '#ui/form/field-trigger.js'
import { IconButton } from '#ui/icon-button'

type KeyDownHandler = (event: KeyboardEvent<HTMLElement>) => void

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

function SingleValueTrigger({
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

function MultiValueTrigger({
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
    <div className={fieldChips()}>
      {selectedIds.map((nodeId) => (
        <TreeSelectChip
          key={nodeId}
          nodeId={nodeId}
          label={resolveLabel(nodeId)}
          removeLabel={removeLabel}
          onRemove={onRemove}
        />
      ))}
      <Popover.Trigger
        id={id}
        disabled={disabled}
        aria-label={placeholderText}
        className={fieldValue()}
        onKeyDown={onKeyDown}
      >
        {selectedIds.length === 0 ? (
          <span className={cx(fieldValueTextClass, fieldPlaceholderClass)}>
            {placeholderText}
          </span>
        ) : null}
      </Popover.Trigger>
    </div>
  )
}

interface TreeSelectFieldProps {
  multiple: boolean
  /** Id forwarded to the field trigger (for `Field` label association). */
  id?: string
  /** Accessible name + placeholder for the field. */
  placeholderText: string
  /** Accessible-name prefix for chip remove buttons (multi). */
  removeLabel: string
  /** Accessible name for the clear button. */
  clearLabel: string
  /** Accessible name for the chevron toggle. */
  toggleLabel: string
  clearable?: boolean
  disabled?: boolean
  readOnly?: boolean
  /** Selected node ids, rendered as chips (multi). */
  selectedIds: string[]
  /** Resolved label of the single-select value, or `null`. */
  singleLabel: string | null
  resolveLabel: (nodeId: string) => string
  onRemove: (nodeId: string) => void
  onClear: () => void
  /** Open the popover (e.g. on ArrowDown/ArrowUp from a closed trigger). */
  onOpen: () => void
  className?: string
  triggerRef: Ref<HTMLDivElement>
}

export function TreeSelectField({
  multiple,
  id,
  placeholderText,
  removeLabel,
  clearLabel,
  toggleLabel,
  clearable,
  disabled,
  readOnly,
  selectedIds,
  singleLabel,
  resolveLabel,
  onRemove,
  onClear,
  onOpen,
  className,
  triggerRef,
}: TreeSelectFieldProps) {
  const inert = disabled || readOnly

  const handleKeyDown = useCallback<KeyDownHandler>(
    (event) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        onOpen()
      }
    },
    [onOpen],
  )

  return (
    <div
      ref={triggerRef}
      data-readonly={readOnly || undefined}
      className={fieldRoot({ class: className })}
    >
      {multiple ? (
        <MultiValueTrigger
          id={id}
          disabled={disabled}
          placeholderText={placeholderText}
          selectedIds={selectedIds}
          removeLabel={removeLabel}
          resolveLabel={resolveLabel}
          onRemove={inert ? undefined : onRemove}
          onKeyDown={handleKeyDown}
        />
      ) : (
        <SingleValueTrigger
          id={id}
          disabled={disabled}
          placeholderText={placeholderText}
          singleLabel={singleLabel}
          onKeyDown={handleKeyDown}
        />
      )}

      {clearable && (
        <IconButton
          className={fieldClear()}
          aria-label={clearLabel}
          onClick={onClear}
          disabled={inert}
          variant="muted"
          size="sm"
        >
          <X />
        </IconButton>
      )}

      <Popover.Trigger
        disabled={disabled}
        aria-label={toggleLabel}
        className={fieldTrigger()}
        onKeyDown={handleKeyDown}
        tabIndex={-1}
      >
        <ChevronDown className={fieldIcon()} />
      </Popover.Trigger>
    </div>
  )
}

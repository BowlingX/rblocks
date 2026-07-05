'use client'

import { type Ref, useCallback } from 'react'

import { Popover } from '@base-ui/react/popover'
import { cx } from 'cva'
import { ChevronDown, X } from 'lucide-react'

import {
  fieldClear,
  fieldIcon,
  fieldRoot,
  fieldTrigger,
} from '#ui/form/field-trigger.js'
import { IconButton } from '#ui/icon-button'

import {
  type KeyDownHandler,
  MultiValueTrigger,
  SingleValueTrigger,
} from './parts.js'
import styles from './styles.module.css'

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
  className,
  triggerRef,
}: TreeSelectFieldProps) {
  const inert = disabled || readOnly

  const hasValue = multiple ? selectedIds.length > 0 : singleLabel !== null
  const showClear = clearable && hasValue

  const handleKeyDown = useCallback<KeyDownHandler>(
    (event) => {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
      event.preventDefault()
      if (!inert) event.currentTarget.click()
    },
    [inert],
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

      {showClear && (
        <IconButton
          className={fieldClear({
            class: cx(styles['clear'], styles['trailing']),
          })}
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
        className={fieldTrigger({ class: styles['trailing'] })}
        onKeyDown={handleKeyDown}
        tabIndex={-1}
      >
        <ChevronDown className={fieldIcon()} />
      </Popover.Trigger>
    </div>
  )
}

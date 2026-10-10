'use client'

import { type FocusEvent, type Ref, useCallback, useRef } from 'react'

import { Popover } from '@base-ui/react/popover'
import { ChevronDown, X } from 'lucide-react'

import {
  fieldClear,
  fieldIcon,
  fieldRoot,
  fieldTrigger,
} from '#ui/form/field-trigger.js'
import { IconButton } from '#ui/icon-button'

import {
  MultiValueTrigger,
  SingleValueTrigger,
  type TriggerProps,
} from './parts.js'
import styles from './styles.module.css'
import { useChipKeyboard } from './use-chip-keyboard.js'

interface TreeSelectFieldProps {
  multiple: boolean
  /** Id, disabled state and aria wiring for the focusable value trigger. */
  triggerProps: TriggerProps
  /** Accessible name + placeholder for the field. */
  placeholderText: string
  /** Accessible-name prefix for chip remove buttons (multi). */
  removeLabel: string
  /** Accessible name for the clear button. */
  clearLabel: string
  /** Accessible name for the chevron toggle. */
  toggleLabel: string
  clearable?: boolean
  readOnly?: boolean
  /** Selected node ids, rendered as chips (multi). */
  selectedIds: string[]
  /** Resolved label of the single-select value, or `null`. */
  singleLabel: string | null
  resolveLabel: (nodeId: string) => string
  onRemove: (nodeId: string) => void
  onClear: () => void
  onFocus: (event: FocusEvent<HTMLElement>) => void
  onBlur: (event: FocusEvent<HTMLElement>) => void
  className?: string
  triggerRef: Ref<HTMLDivElement>
}

export function TreeSelectField({
  multiple,
  triggerProps,
  placeholderText,
  removeLabel,
  clearLabel,
  toggleLabel,
  clearable,
  readOnly,
  selectedIds,
  singleLabel,
  resolveLabel,
  onRemove,
  onClear,
  onFocus,
  onBlur,
  className,
  triggerRef,
}: TreeSelectFieldProps) {
  const { disabled } = triggerProps

  const hasValue = multiple ? selectedIds.length > 0 : singleLabel !== null
  const showClear = clearable && hasValue && !readOnly

  const valueTriggerRef = useRef<HTMLButtonElement>(null)
  const chipsRef = useRef<HTMLDivElement>(null)
  const { handleTriggerKeyDown, handleChipKeyDown, removeChip, focusTarget } =
    useChipKeyboard({
      chipIds: selectedIds,
      onRemove: disabled || readOnly ? undefined : onRemove,
      chipsRef,
      triggerRef: valueTriggerRef,
    })
  const handleClear = useCallback(() => {
    onClear()
    focusTarget(null)
  }, [onClear, focusTarget])

  return (
    <div
      ref={triggerRef}
      data-readonly={readOnly || undefined}
      className={fieldRoot({ class: className })}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      {multiple ? (
        <MultiValueTrigger
          {...triggerProps}
          ref={valueTriggerRef}
          chipsRef={chipsRef}
          placeholderText={placeholderText}
          selectedIds={selectedIds}
          removeLabel={removeLabel}
          resolveLabel={resolveLabel}
          onRemove={removeChip}
          onChipKeyDown={handleChipKeyDown}
          onKeyDown={handleTriggerKeyDown}
        />
      ) : (
        <SingleValueTrigger
          {...triggerProps}
          ref={valueTriggerRef}
          placeholderText={placeholderText}
          singleLabel={singleLabel}
          onKeyDown={handleTriggerKeyDown}
        />
      )}

      {showClear && (
        <IconButton
          className={fieldClear({
            errorOffset: true,
            class: styles['trailing'],
          })}
          aria-label={clearLabel}
          tabIndex={-1}
          onClick={handleClear}
          disabled={disabled}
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
        onKeyDown={handleTriggerKeyDown}
        tabIndex={-1}
      >
        <ChevronDown className={fieldIcon()} />
      </Popover.Trigger>
    </div>
  )
}

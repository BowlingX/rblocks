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

import type { TreeSelectState } from './use-tree-select-state.js'

import {
  MultiValueTrigger,
  SingleValueTrigger,
  type TriggerProps,
} from './parts.js'
import styles from './styles.module.css'
import { useChipKeyboard } from './use-chip-keyboard.js'

export interface TreeSelectLabels {
  /** Accessible name + placeholder for the field. */
  placeholder: string
  /** Accessible-name prefix for chip remove buttons (multi). */
  remove: string
  /** Accessible name for the clear button. */
  clear: string
  /** Accessible name for the chevron toggle. */
  toggle: string
}

interface TreeSelectFieldProps {
  /** Id, disabled state and aria wiring for the focusable value trigger. */
  triggerProps: TriggerProps
  labels: TreeSelectLabels
  selection: Pick<
    TreeSelectState,
    | 'multiple'
    | 'selectedIds'
    | 'singleLabel'
    | 'resolveLabel'
    | 'toggle'
    | 'clear'
  >
  clearable?: boolean
  readOnly?: boolean
  onFocus: (event: FocusEvent<HTMLElement>) => void
  onBlur: (event: FocusEvent<HTMLElement>) => void
  className?: string
  triggerRef: Ref<HTMLDivElement>
}

export function TreeSelectField({
  triggerProps,
  labels,
  selection,
  clearable,
  readOnly,
  onFocus,
  onBlur,
  className,
  triggerRef,
}: TreeSelectFieldProps) {
  const { disabled } = triggerProps
  const { multiple, selectedIds, singleLabel, resolveLabel, toggle, clear } =
    selection

  const hasValue = multiple ? selectedIds.length > 0 : singleLabel !== null
  const showClear = clearable && hasValue && !readOnly

  const valueTriggerRef = useRef<HTMLButtonElement>(null)
  const chipsRef = useRef<HTMLDivElement>(null)
  const { handleTriggerKeyDown, handleChipsKeyDown, removeChip } =
    useChipKeyboard({
      chipIds: selectedIds,
      onRemove: toggle,
      removable: !disabled && !readOnly,
      chipsRef,
      triggerRef: valueTriggerRef,
    })
  const handleClear = useCallback(() => {
    valueTriggerRef.current?.focus()
    clear()
  }, [clear])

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
          placeholderText={labels.placeholder}
          selectedIds={selectedIds}
          removeLabel={labels.remove}
          resolveLabel={resolveLabel}
          onRemove={removeChip}
          onChipsKeyDown={handleChipsKeyDown}
          onKeyDown={handleTriggerKeyDown}
        />
      ) : (
        <SingleValueTrigger
          {...triggerProps}
          ref={valueTriggerRef}
          placeholderText={labels.placeholder}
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
          aria-label={labels.clear}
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
        aria-label={labels.toggle}
        className={fieldTrigger({ class: styles['trailing'] })}
        onKeyDown={handleTriggerKeyDown}
        tabIndex={-1}
      >
        <ChevronDown className={fieldIcon()} />
      </Popover.Trigger>
    </div>
  )
}

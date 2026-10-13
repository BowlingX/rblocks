'use client'

import { type FocusEvent, type Ref, useCallback, useRef } from 'react'

import { Popover } from '@base-ui/react/popover'
import { ChevronDown } from 'lucide-react'

import { FieldClearButton } from '#ui/form/field-clear-button.jsx'
import {
  fieldClear,
  fieldIcon,
  fieldRoot,
  fieldTrigger,
} from '#ui/form/field-trigger.js'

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

function useValueTrigger({
  triggerProps,
  labels,
  selection: { selectedIds, toggle, clear },
  readOnly,
}: Omit<TreeSelectFieldProps, 'triggerRef'>) {
  const valueTriggerRef = useRef<HTMLButtonElement>(null)
  const chipsRef = useRef<HTMLDivElement>(null)
  const { handleTriggerKeyDown, handleChipsKeyDown, removeChip } =
    useChipKeyboard({
      chipIds: selectedIds,
      onRemove: toggle,
      removable: !triggerProps.disabled && !readOnly,
      chipsRef,
      triggerRef: valueTriggerRef,
    })
  const handleClear = useCallback(() => {
    valueTriggerRef.current?.focus()
    clear()
  }, [clear])
  return {
    valueProps: {
      ...triggerProps,
      ref: valueTriggerRef,
      placeholderText: labels.placeholder,
      onKeyDown: handleTriggerKeyDown,
    },
    chipProps: {
      chipsRef,
      onRemove: removeChip,
      onChipsKeyDown: handleChipsKeyDown,
    },
    handleTriggerKeyDown,
    handleClear,
  }
}

export function TreeSelectField({
  triggerRef,
  ...props
}: TreeSelectFieldProps) {
  const { triggerProps, labels, selection, readOnly } = props
  const { disabled } = triggerProps
  const { multiple, selectedIds, singleLabel } = selection
  const hasValue = multiple ? selectedIds.length > 0 : singleLabel !== null
  const { valueProps, chipProps, handleTriggerKeyDown, handleClear } =
    useValueTrigger(props)

  return (
    <div
      ref={triggerRef}
      data-readonly={readOnly || undefined}
      className={fieldRoot({ class: props.className })}
      onFocus={props.onFocus}
      onBlur={props.onBlur}
    >
      {multiple ? (
        <MultiValueTrigger
          {...valueProps}
          {...chipProps}
          selectedIds={selectedIds}
          removeLabel={labels.remove}
          resolveLabel={selection.resolveLabel}
        />
      ) : (
        <SingleValueTrigger {...valueProps} singleLabel={singleLabel} />
      )}
      {props.clearable && hasValue && !readOnly && (
        <FieldClearButton
          className={fieldClear({
            errorOffset: true,
            class: styles['trailing'],
          })}
          label={labels.clear}
          onClear={handleClear}
          disabled={disabled}
        />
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

'use client'

import { memo, useCallback } from 'react'

import type { CheckState } from '#ui/tree'

import { Checkbox } from '#ui/form/checkbox'

interface LeadingCheckboxProps {
  nodeId: string
  label: string
  state: CheckState
  onToggle: (nodeId: string) => void
  readOnly?: boolean
  disabled?: boolean
}

export const LeadingCheckbox = memo(function LeadingCheckbox({
  nodeId,
  label,
  state,
  onToggle,
  readOnly,
  disabled,
}: LeadingCheckboxProps) {
  const handleChange = useCallback(() => onToggle(nodeId), [onToggle, nodeId])

  return (
    <Checkbox
      size="sm"
      tabIndex={-1}
      aria-label={label}
      checked={state === 'checked'}
      indeterminate={state === 'indeterminate'}
      onCheckedChange={handleChange}
      readOnly={readOnly}
      disabled={disabled}
    />
  )
})

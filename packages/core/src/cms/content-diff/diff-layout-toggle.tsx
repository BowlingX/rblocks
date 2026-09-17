'use client'

import { type ReactNode, useCallback, useMemo } from 'react'

import { Columns2, Square } from 'lucide-react'
import { useIntl } from 'react-intl'

import { ToggleGroup } from '#ui/toggle-group'
import { Toolbar } from '#ui/toolbar'
import { Tooltip } from '#ui/tooltip'

import type { DiffLayout } from './document-diff.js'

import { messages } from './content-diff.lang.js'

function LayoutItem({
  value,
  icon,
  label,
}: {
  value: DiffLayout
  icon: ReactNode
  label: string
}) {
  const triggerProps = useMemo(
    () => ({
      render: (
        <Toolbar.Button
          render={
            <ToggleGroup.Item value={value} icon={icon} aria-label={label} />
          }
        />
      ),
    }),
    [value, icon, label],
  )
  return (
    <Tooltip trigger={null} triggerProps={triggerProps}>
      {label}
    </Tooltip>
  )
}

/** Side by side or unified, as a toolbar toggle group. */
export function DiffLayoutToggle({
  value,
  onChange,
  disabled,
}: {
  value: DiffLayout
  onChange: (layout: DiffLayout) => void
  disabled?: boolean
}) {
  const intl = useIntl()
  const groupValue = useMemo(() => [value], [value])
  const handleChange = useCallback(
    (next: string[]) => {
      if (next[0]) onChange(next[0] as DiffLayout)
    },
    [onChange],
  )
  return (
    <ToggleGroup.Root
      value={groupValue}
      onValueChange={handleChange}
      disabled={disabled}
    >
      <LayoutItem
        value="split"
        icon={<Columns2 />}
        label={intl.formatMessage(messages.layoutSplit)}
      />
      <LayoutItem
        value="unified"
        icon={<Square />}
        label={intl.formatMessage(messages.layoutUnified)}
      />
    </ToggleGroup.Root>
  )
}

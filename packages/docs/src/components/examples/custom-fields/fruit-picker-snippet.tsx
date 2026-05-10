import { useCallback, useMemo, useRef, useState } from 'react'

import { createCustomField, field } from '@rblocks/core/schema'
import { Button } from '@rblocks/core/ui/button'
import { AsyncCombobox } from '@rblocks/core/ui/form/combobox'
import {
  type CustomControlProps,
  defineCustomControls,
} from '@rblocks/core/ui/form/json-form'
import { Popover, useFormAnchorPositioner } from '@rblocks/core/ui/popover'

interface Fruit {
  value: string
  label: string
}

const FRUITS: readonly Fruit[] = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'cherry', label: 'Cherry' },
  { value: 'durian', label: 'Durian' },
  { value: 'elderberry', label: 'Elderberry' },
]

async function searchFruits(query: string) {
  await new Promise((r) => setTimeout(r, 100))
  return FRUITS.filter((f) =>
    f.label.toLowerCase().includes(query.toLowerCase()),
  )
}

function resolveFruits(values: string[]) {
  return Promise.resolve(FRUITS.filter((f) => values.includes(f.value)))
}

function FruitPicker({
  id,
  value,
  onChange,
  onFocus,
  onBlur,
  disabled,
}: CustomControlProps<string | null>) {
  const [open, setOpen] = useState(false)
  const label = useMemo(
    () => FRUITS.find((f) => f.value === value)?.label ?? 'Choose a fruit',
    [value],
  )

  const handleValueChange = useCallback(
    (next: string | null) => {
      onChange(next)
      setOpen(false)
    },
    [onChange],
  )
  const handleClear = useCallback(
    () => handleValueChange(null),
    [handleValueChange],
  )

  const triggerRef = useRef<HTMLButtonElement>(null)
  const triggerProps = useMemo(
    () => ({ id, onFocus, onBlur, disabled, ref: triggerRef }),
    [id, onFocus, onBlur, disabled],
  )

  // Anchor against the form's bounds when present — flies out the side of a
  // narrow editor column. Returns undefined at the top level, so the popover
  // falls back to default trigger-anchored positioning.
  const positionerProps = useFormAnchorPositioner(triggerRef)

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      triggerProps={triggerProps}
      positionerProps={positionerProps}
      renderTrigger={
        <Button variant="secondary" size="sm">
          {label}
        </Button>
      }
    >
      <AsyncCombobox<string>
        search={searchFruits}
        resolve={resolveFruits}
        value={value}
        onValueChange={handleValueChange}
        placeholder="Search fruits…"
        clearable
        onClear={handleClear}
        minChars={0}
      />
    </Popover>
  )
}

export const customControls = defineCustomControls({ fruitPicker: FruitPicker })
const customField = createCustomField<typeof customControls>()

export const fruitSchema = field.object({
  fruit: customField(field.string().nullable(), {
    label: 'Favourite fruit',
    description: 'Click the trigger to open a popover with an async combobox',
    control: { name: 'fruitPicker' },
  }),
})

import type { TextDirection } from '@base-ui/react/direction-provider'

/** A chip index before any removal, or `null` for the value trigger. */
type FocusTarget = number | null

export type ChipKeyAction =
  | { type: 'focus'; target: FocusTarget }
  | { type: 'remove'; index: number; target: FocusTarget }
  | { type: 'open' }

function navigationKeys(direction: TextDirection) {
  return direction === 'rtl'
    ? (['ArrowRight', 'ArrowLeft'] as const)
    : (['ArrowLeft', 'ArrowRight'] as const)
}

function removeAction(index: number, count: number): ChipKeyAction {
  const neighbour = index < count - 1 ? index + 1 : index - 1
  return { type: 'remove', index, target: neighbour >= 0 ? neighbour : null }
}

/** What a key does on the chip at `index`, following Base UI's combobox chips. */
export function getChipKeyAction(
  key: string,
  index: number,
  count: number,
  direction: TextDirection,
  removable: boolean,
): ChipKeyAction | null {
  const [previousKey, nextKey] = navigationKeys(direction)
  switch (key) {
    case previousKey:
      return { type: 'focus', target: index > 0 ? index - 1 : null }
    case nextKey:
      return { type: 'focus', target: index < count - 1 ? index + 1 : null }
    case 'Backspace':
    case 'Delete':
      return removable ? removeAction(index, count) : null
    case 'Enter':
    case ' ':
      return { type: 'focus', target: null }
    case 'ArrowDown':
    case 'ArrowUp':
      return { type: 'open' }
    default:
      return null
  }
}

/** What a key does on the value trigger, which sits after the last chip. */
export function getTriggerKeyAction(
  key: string,
  count: number,
  direction: TextDirection,
  removable: boolean,
): ChipKeyAction | null {
  if (key === 'ArrowDown' || key === 'ArrowUp') return { type: 'open' }
  if (count === 0) return null
  if (key === navigationKeys(direction)[0]) {
    return { type: 'focus', target: count - 1 }
  }
  return key === 'Backspace' && removable
    ? { type: 'remove', index: count - 1, target: null }
    : null
}

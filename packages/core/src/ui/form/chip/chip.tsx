import {
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
  useCallback,
} from 'react'

import { cx } from 'cva'
import { X } from 'lucide-react'

import styles from './styles.module.css'

interface ChipProps extends Omit<ComponentProps<'span'>, 'children'> {
  children: ReactNode
  /** When provided, renders a remove button that calls this on click. */
  onRemove?: () => void
  /** Accessible label for the remove button. */
  removeLabel?: string
}

const keepFocus = (event: MouseEvent) => event.preventDefault()

/**
 * A small token displaying a selected value, with an optional remove button.
 * The remove button is pointer-only (keyboard users remove the focused chip
 * with Backspace) and stops event propagation so it can sit inside a
 * clickable trigger without toggling it.
 */
export function Chip({
  children,
  onRemove,
  removeLabel,
  className,
  ...props
}: ChipProps) {
  const handleRemove = useCallback(
    (event: MouseEvent) => {
      event.stopPropagation()
      onRemove?.()
    },
    [onRemove],
  )

  return (
    <span {...props} className={cx(styles['chip'], className)}>
      <span className={styles['chipLabel']}>{children}</span>
      {onRemove && (
        <button
          type="button"
          tabIndex={-1}
          className={styles['chipRemove']}
          aria-label={removeLabel}
          onMouseDown={keepFocus}
          onClick={handleRemove}
        >
          <X className={styles['chipRemoveIcon']} />
        </button>
      )}
    </span>
  )
}

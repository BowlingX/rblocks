import { type MouseEvent, type ReactNode, useCallback } from 'react'

import { cx } from 'cva'
import { X } from 'lucide-react'

import styles from './styles.module.css'

interface ChipProps {
  children: ReactNode
  /** When provided, renders a remove button that calls this on click. */
  onRemove?: () => void
  /** Accessible label for the remove button. */
  removeLabel?: string
  className?: string
}

/**
 * A small token displaying a selected value, with an optional remove button.
 * The remove button stops event propagation so it can sit inside a clickable
 * trigger without toggling it.
 */
export function Chip({
  children,
  onRemove,
  removeLabel,
  className,
}: ChipProps) {
  const handleRemove = useCallback(
    (event: MouseEvent) => {
      event.stopPropagation()
      onRemove?.()
    },
    [onRemove],
  )

  return (
    <span className={cx(styles['chip'], className)}>
      <span className={styles['chipLabel']}>{children}</span>
      {onRemove && (
        <button
          type="button"
          className={styles['chipRemove']}
          aria-label={removeLabel}
          onClick={handleRemove}
        >
          <X className={styles['chipRemoveIcon']} />
        </button>
      )}
    </span>
  )
}

export { styles as chipStyles }

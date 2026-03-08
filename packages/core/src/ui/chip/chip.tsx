import clsx from 'clsx'
import { X } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import styles from './styles.module.css'

interface ChipProps extends Omit<ComponentProps<'span'>, 'children'> {
  children: ReactNode
  /** Show a remove button */
  onRemove?: () => void
  disabled?: boolean
}

export function Chip({
  children,
  onRemove,
  disabled,
  className,
  ...rest
}: ChipProps) {
  return (
    <span
      className={clsx(styles.root, className)}
      data-disabled={disabled || undefined}
      {...rest}
    >
      <span className={styles.label}>{children}</span>
      {onRemove && (
        <button
          type="button"
          className={styles.remove}
          onClick={onRemove}
          disabled={disabled}
          aria-label="Remove"
          tabIndex={-1}
        >
          <X className={styles.removeIcon} />
        </button>
      )}
    </span>
  )
}

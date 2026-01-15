import { ComponentProps, ReactNode } from 'react'
import styles from './styles.module.css'

interface PanelProps extends ComponentProps<'div'> {
  /** The title displayed in the header */
  title: ReactNode
  /** Optional content to display at the end of the header (e.g., actions, badges) */
  suffix?: ReactNode
  /** The panel content */
  children: ReactNode
  /** Whether to show error styling */
  hasErrors?: boolean
}

export default function Panel({
  title,
  suffix,
  children,
  hasErrors,
  className,
  ...rest
}: PanelProps) {
  return (
    <div
      className={`${styles.root} ${className ?? ''}`}
      data-has-errors={hasErrors || undefined}
      {...rest}
    >
      <div className={styles.header} data-has-errors={hasErrors || undefined}>
        <span className={styles.headerTitle}>{title}</span>
        {suffix}
      </div>
      <div className={styles.content}>{children}</div>
    </div>
  )
}

export { Panel }

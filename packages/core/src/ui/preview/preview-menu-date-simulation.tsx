'use client'

import {
  type ChangeEvent,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useState,
} from 'react'

import { cx } from 'cva'
import { X } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Input } from '#ui/form/input'
import { IconButton } from '#ui/icon-button'
import { inlineRow } from '#ui/shared/inline-row.js'
import {
  dateTimeLocalInputToIso,
  isoToDateTimeLocalInput,
} from '#utils/format-datetime.js'

import { messages } from './preview.lang.js'
import styles from './styles.module.css'

export interface PreviewMenuDateSimulationProps {
  /** Simulated date as an ISO string; `null` previews at the real time. */
  value: string | null
  onChange: (next: string | null) => void
  className?: string
}

/**
 * Datetime field that pins the preview to a simulated moment. Edits are
 * committed on blur or Enter, so partial segment edits don't fire.
 */
export function MenuDateSimulation({
  value,
  onChange,
  className,
}: PreviewMenuDateSimulationProps) {
  const intl = useIntl()
  const [draft, setDraft] = useState(() => isoToDateTimeLocalInput(value))

  useEffect(() => {
    setDraft(isoToDateTimeLocalInput(value))
  }, [value])

  const handleChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    setDraft(event.target.value)
  }, [])

  const commit = useCallback(() => {
    if (draft === isoToDateTimeLocalInput(value)) return
    onChange(draft ? dateTimeLocalInputToIso(draft) : null)
  }, [draft, value, onChange])

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key === 'Enter') commit()
    },
    [commit],
  )

  const handleClear = useCallback(() => {
    setDraft('')
    onChange(null)
  }, [onChange])

  return (
    <div className={cx(inlineRow(), className)}>
      <Input
        type="datetime-local"
        className={styles['dateSimulationInput']}
        aria-label={intl.formatMessage(messages.simulatedDate)}
        value={draft}
        onChange={handleChange}
        onBlur={commit}
        onKeyDown={handleKeyDown}
      />
      {value != null && (
        <IconButton
          aria-label={intl.formatMessage(messages.clearSimulatedDate)}
          onClick={handleClear}
        >
          <X />
        </IconButton>
      )}
    </div>
  )
}

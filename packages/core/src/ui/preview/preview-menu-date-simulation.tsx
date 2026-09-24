'use client'

import {
  type ChangeEvent,
  type KeyboardEvent,
  useCallback,
  useState,
} from 'react'

import { useIntl } from 'react-intl'

import { Input } from '#ui/form/input'
import {
  dateTimeLocalInputToIso,
  isoToDateTimeLocalInput,
} from '#utils/format-datetime.js'

import { messages } from './preview.lang.js'

export interface PreviewMenuDateSimulationProps {
  /** Simulated date as an ISO string; `null` previews at the real time. */
  value: string | null
  onChange: (next: string | null) => void
  className?: string
}

/** Datetime field pinning the preview to a simulated moment; commits on blur or Enter. */
export function MenuDateSimulation({
  value,
  onChange,
  className,
}: PreviewMenuDateSimulationProps) {
  const intl = useIntl()
  const [draft, setDraft] = useState(() => isoToDateTimeLocalInput(value))
  const [syncedValue, setSyncedValue] = useState(value)
  if (syncedValue !== value) {
    setSyncedValue(value)
    setDraft(isoToDateTimeLocalInput(value))
  }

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
    <Input
      type="datetime-local"
      wrapperClassName={className}
      aria-label={intl.formatMessage(messages.simulatedDate)}
      value={draft}
      onChange={handleChange}
      onBlur={commit}
      onKeyDown={handleKeyDown}
      clearable
      onClear={handleClear}
    />
  )
}

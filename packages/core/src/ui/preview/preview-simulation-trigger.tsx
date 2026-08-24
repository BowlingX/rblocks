'use client'

import { cx } from 'cva'
import { CalendarClock, ChevronDown } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Tooltip } from '#ui/tooltip'
import { VisuallyHidden } from '#ui/visually-hidden'
import { DATETIME_DISPLAY_FORMAT } from '#utils/format-datetime.js'

import { type PreviewSource, sourceLabel } from './preview-simulation-shared.js'
import { messages } from './preview.lang.js'
import styles from './styles.module.css'

const DATE_TOOLTIP_TRIGGER_PROPS = { render: <span /> }

function DateIndicator({ date }: { date: string }) {
  const intl = useIntl()
  return (
    <Tooltip
      trigger={
        <>
          <CalendarClock
            aria-hidden
            className={cx(styles['deviceIcon'], styles['triggerDateIcon'])}
          />
          <VisuallyHidden>
            {intl.formatMessage(messages.dateSimulationActive)}
          </VisuallyHidden>
        </>
      }
      triggerProps={DATE_TOOLTIP_TRIGGER_PROPS}
    >
      {intl.formatDate(date, DATETIME_DISPLAY_FORMAT)}
    </Tooltip>
  )
}

export function TriggerSummary({
  source,
  variantLabel,
  date,
}: {
  source: PreviewSource
  variantLabel: string | null
  date: string | null
}) {
  const intl = useIntl()
  return (
    <>
      <VisuallyHidden>
        {intl.formatMessage(messages.previewSettings)}:
      </VisuallyHidden>
      {sourceLabel(intl, source)}
      {variantLabel != null && (
        <span className={styles['triggerVariant']}>{variantLabel}</span>
      )}
      {date != null && <DateIndicator date={date} />}
      <ChevronDown aria-hidden className={styles['deviceIcon']} />
    </>
  )
}

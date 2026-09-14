'use client'

import { type ComponentProps, useCallback, useMemo, useState } from 'react'

import { RefreshCw } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'
import { Tooltip } from '#ui/tooltip'

import { messages } from './refresh-button.lang.js'
import styles from './refresh-button.module.css'

interface RefreshButtonProps extends Pick<
  ComponentProps<typeof IconButton>,
  'onClick' | 'size' | 'ref' | 'disabled'
> {
  /** Accessible name, and the tooltip unless the data is stale. */
  label?: string
  /** Whether an external data request is in progress. */
  loading?: boolean
  /** Whether the associated data is stale. Shows an accent dot indicator. */
  stale?: boolean
}

export function RefreshButton({
  label,
  loading,
  stale,
  size = 'sm',
  ref,
  disabled,
  ...rest
}: RefreshButtonProps) {
  const intl = useIntl()
  const [spinning, setSpinning] = useState(false)
  const handleAnimationStart = useCallback(() => setSpinning(true), [])
  const handleAnimationIteration = useCallback(() => {
    if (!loading) setSpinning(false)
  }, [loading])

  const showStale = !!stale && !loading
  const name = label ?? intl.formatMessage(messages.refreshExternalData)

  const triggerProps = useMemo(
    () => ({
      render: (
        <IconButton
          ref={ref}
          className={styles['root']}
          aria-label={name}
          size={size}
          variant="ghost"
          disabled={loading || disabled}
          {...rest}
        />
      ),
    }),
    [ref, size, loading, rest, disabled, name],
  )

  return (
    <Tooltip
      triggerProps={triggerProps}
      trigger={
        <>
          <RefreshCw
            className={styles['icon']}
            data-spinning={loading || spinning || undefined}
            onAnimationStart={handleAnimationStart}
            onAnimationIteration={handleAnimationIteration}
          />
          {showStale && <span className={styles['dot']} />}
        </>
      }
    >
      {showStale ? intl.formatMessage(messages.staleData) : name}
    </Tooltip>
  )
}

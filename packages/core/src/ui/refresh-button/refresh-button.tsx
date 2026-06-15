'use client'

import {
  type ComponentProps,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'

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
  /** Whether an external data request is in progress. */
  loading?: boolean
  /** Whether the associated data is stale. Shows an accent dot indicator. */
  stale?: boolean
}

export function RefreshButton({
  loading,
  stale,
  size = 'sm',
  ref,
  disabled,
  ...rest
}: RefreshButtonProps) {
  const intl = useIntl()
  const [spinning, setSpinning] = useState(false)

  useEffect(() => {
    if (loading) setSpinning(true)
  }, [loading])

  const handleAnimationIteration = useCallback(() => {
    if (!loading) setSpinning(false)
  }, [loading])

  const showStale = !!stale && !loading

  const triggerProps = useMemo(
    () => ({
      render: (
        <IconButton
          ref={ref}
          className={styles['root']}
          aria-label={intl.formatMessage(messages.refreshExternalData)}
          size={size}
          variant="ghost"
          disabled={loading || disabled}
          {...rest}
        />
      ),
    }),
    [ref, size, loading, rest, disabled, intl],
  )

  return (
    <Tooltip
      disabled={!showStale}
      triggerProps={triggerProps}
      trigger={
        <>
          <RefreshCw
            className={styles['icon']}
            data-spinning={spinning || undefined}
            onAnimationIteration={handleAnimationIteration}
          />
          {showStale && <span className={styles['dot']} />}
        </>
      }
    >
      Stale data — requires refresh
    </Tooltip>
  )
}

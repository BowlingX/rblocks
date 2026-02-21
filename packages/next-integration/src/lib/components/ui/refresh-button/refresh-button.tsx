'use client'

import { RefreshCw } from 'lucide-react'
import { type ComponentProps, useCallback, useEffect, useState } from 'react'
import { IconButton } from '@/lib/components/ui/icon-button'
import { Tooltip } from '@/lib/components/ui/tooltip'
import styles from './refresh-button.module.css'

interface RefreshButtonProps
  extends Pick<ComponentProps<typeof IconButton>, 'onClick' | 'size' | 'ref'> {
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
  ...rest
}: RefreshButtonProps) {
  const [spinning, setSpinning] = useState(false)

  useEffect(() => {
    if (loading) setSpinning(true)
  }, [loading])

  const handleAnimationIteration = useCallback(() => {
    if (!loading) setSpinning(false)
  }, [loading])

  const showStale = !!stale && !loading

  return (
    <Tooltip
      disabled={!showStale}
      triggerProps={{
        render: (
          <IconButton
            ref={ref}
            className={styles.root}
            aria-label="Refresh external data"
            size={size}
            variant="ghost"
            disabled={loading}
            {...rest}
          />
        ),
      }}
      trigger={
        <>
          <RefreshCw
            className={styles.icon}
            data-spinning={spinning || undefined}
            onAnimationIteration={handleAnimationIteration}
          />
          {showStale && <span className={styles.dot} />}
        </>
      }
    >
      Stale data — requires refresh
    </Tooltip>
  )
}

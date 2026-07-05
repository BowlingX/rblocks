'use client'

import { useIntl } from 'react-intl'

import { Button } from '#ui/button'

import { messages } from './asset-edit-dialog.lang.js'
import styles from './styles.module.css'

interface AssetEditFormActionsProps {
  dirty: boolean
  loading: boolean
  readOnly?: boolean
  onReset: () => void
}

export function AssetEditFormActions({
  dirty,
  loading,
  readOnly,
  onReset,
}: AssetEditFormActionsProps) {
  const intl = useIntl()
  return (
    <div className={styles['formActions']}>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={!dirty || loading}
        onClick={onReset}
      >
        {intl.formatMessage(messages.reset)}
      </Button>
      <Button
        type="submit"
        variant="primary"
        size="sm"
        disabled={!dirty || loading || readOnly}
      >
        {intl.formatMessage(loading ? messages.saving : messages.save)}
      </Button>
    </div>
  )
}

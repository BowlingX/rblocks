'use client'

import { useIntl } from 'react-intl'

import { Button } from '#ui/button'

import { messages } from './asset-edit-dialog.lang.js'

interface AssetEditFormActionsProps {
  /** Id of the form the pinned footer submits. */
  form: string
  dirty: boolean
  loading: boolean
  readOnly?: boolean
  onReset: () => void
}

export function AssetEditFormActions({
  form,
  dirty,
  loading,
  readOnly,
  onReset,
}: AssetEditFormActionsProps) {
  const intl = useIntl()
  return (
    <>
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
        form={form}
        variant="primary"
        size="sm"
        disabled={!dirty || loading || readOnly}
      >
        {intl.formatMessage(loading ? messages.saving : messages.save)}
      </Button>
    </>
  )
}

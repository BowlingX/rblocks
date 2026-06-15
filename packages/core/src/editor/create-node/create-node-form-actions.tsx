import { FormattedMessage } from 'react-intl'

import { Button } from '#ui/button'
import { Panel } from '#ui/panel'

interface CreateNodeFormActionsProps {
  submitting: boolean
  onCancel?: () => void
}

export function CreateNodeFormActions({
  submitting,
  onCancel,
}: CreateNodeFormActionsProps) {
  return (
    <Panel.Footer>
      {onCancel && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onCancel}
          disabled={submitting}
        >
          <FormattedMessage defaultMessage="Cancel" />
        </Button>
      )}
      <Button type="submit" variant="primary" size="sm" disabled={submitting}>
        {submitting ? (
          <FormattedMessage defaultMessage="Creating…" />
        ) : (
          <FormattedMessage defaultMessage="Create" />
        )}
      </Button>
    </Panel.Footer>
  )
}

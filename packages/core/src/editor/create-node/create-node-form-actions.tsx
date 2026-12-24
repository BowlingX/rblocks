import { FormattedMessage } from 'react-intl'

import { Button } from '#ui/button'
import { Panel } from '#ui/panel'

interface CreateNodeFormActionsProps {
  submitting: boolean
  /** Submitting leads to another page before anything is created. */
  next?: boolean
  disabled?: boolean
  onCancel?: () => void
}

function SubmitLabel({
  submitting,
  next,
}: Pick<CreateNodeFormActionsProps, 'submitting' | 'next'>) {
  if (next) return <FormattedMessage defaultMessage="Next" />
  if (submitting) return <FormattedMessage defaultMessage="Creating…" />
  return <FormattedMessage defaultMessage="Create" />
}

export function CreateNodeFormActions({
  submitting,
  next = false,
  disabled = false,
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
      <Button
        type="submit"
        variant="primary"
        size="sm"
        disabled={submitting || disabled}
      >
        <SubmitLabel submitting={submitting} next={next} />
      </Button>
    </Panel.Footer>
  )
}

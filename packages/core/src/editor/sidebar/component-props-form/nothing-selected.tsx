import { FormattedMessage } from 'react-intl'

import { emptyState } from '#ui/shared/empty-state.js'

/** The inspector's placeholder while no node is selected. */
export function NothingSelected() {
  return (
    <div className={emptyState()}>
      <FormattedMessage defaultMessage="Nothing selected." />
    </div>
  )
}

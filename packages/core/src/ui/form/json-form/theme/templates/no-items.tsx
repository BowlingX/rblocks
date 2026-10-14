import { useIntl } from 'react-intl'

import { messages } from '#ui/form/json-form/json-form.lang.js'
import { emptyState } from '#ui/shared/empty-state.js'

import styles from './no-items.module.css'

/** The hint of a list or a record without entries, as tall as one of its rows. */
export function NoItems({ className }: { className?: string }) {
  return (
    <div className={emptyState({ class: [styles['root'], className] })}>
      {useIntl().formatMessage(messages.noItems)}
    </div>
  )
}

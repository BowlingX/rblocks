import type { IntlShape } from 'react-intl'

import { field } from '#schema'

import { treeLocationField } from './tree-location-control.js'
import { messages } from './tree-location.lang.js'

/** The "Location" picker of the create forms; the value is a row id or the root option. */
export function locationField(intl: IntlShape) {
  return treeLocationField(field.string().min(1), {
    label: intl.formatMessage(messages.locationLabel),
    control: { name: 'treeLocation' },
  })
}

import type { IntlShape } from 'react-intl'

import { type NameFieldMessages, nodeNameField } from '#editor/create-node'
import { defineComponent, field } from '#schema'

export function createNameOnlyDefinition<TType extends string>(
  type: TType,
  intl: IntlShape,
  messages: NameFieldMessages,
) {
  return defineComponent({
    type,
    props: field.object({ name: nodeNameField(intl, messages) }),
  })
}

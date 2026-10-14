import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    properties: { defaultMessage: 'Properties' },
    object: { defaultMessage: 'Object' },
    empty: { defaultMessage: '(empty)' },
    noItems: { defaultMessage: 'No items' },
    invalidValue: { defaultMessage: 'Invalid value' },
    fieldPath: { defaultMessage: 'Field path' },
    formErrors: { defaultMessage: 'Form errors' },
    form: { defaultMessage: 'Form' },
    dragToReorder: { defaultMessage: 'Drag to reorder' },
    errors: { defaultMessage: 'Errors' },
    addItem: { defaultMessage: 'Add Item' },
    clearInput: { defaultMessage: 'clear input' },
    copy: { defaultMessage: 'Copy' },
    remove: { defaultMessage: 'Remove' },
    key: { defaultMessage: 'Key' },
  }),
  itemCount: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage: '{count, plural, one {# item} other {# items}}',
  }),
  unionOption: defineMessage<{ readonly position: MessageValue }>({
    defaultMessage: 'Option {position}',
  }),
}

import { defineMessage } from 'react-intl'

export const messages = {
  items: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage: '{count, plural, one {# item} other {# items}}',
  }),
  searchResults: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage: '{count, plural, one {# result} other {# results}}',
  }),
}

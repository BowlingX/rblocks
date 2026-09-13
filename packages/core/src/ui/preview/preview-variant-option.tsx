import type { IntlShape } from 'react-intl'

import type { SelectOption } from '#ui/form/select'

import { Badge } from '#ui/badge'

import type { PreviewVariantItem } from './preview-simulation-shared.js'

import { messages } from './preview.lang.js'

export function variantOption(
  intl: IntlShape,
  item: PreviewVariantItem,
): SelectOption<string> {
  return {
    value: item.id,
    label: item.label,
    description: (item.schedule || item.activeAtDate) && (
      <>
        {item.schedule}
        {item.activeAtDate && (
          <Badge variant="success">
            {intl.formatMessage(messages.variantActive)}
          </Badge>
        )}
      </>
    ),
  }
}

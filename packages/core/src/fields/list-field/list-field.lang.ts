import { defineMessages } from 'react-intl/server'

export const messages = defineMessages({
  filters: { defaultMessage: 'Filters' },
  includeBelow: { defaultMessage: 'Include items below' },
  order: { defaultMessage: 'Order' },
  direction: { defaultMessage: 'Direction' },
  ascending: { defaultMessage: 'Ascending' },
  descending: { defaultMessage: 'Descending' },
  numberOfItems: { defaultMessage: 'Number of items' },
  items: { defaultMessage: 'Items' },
  sortCreation: { defaultMessage: 'Creation order' },
  sortCreated: { defaultMessage: 'Created' },
  sortUpdated: { defaultMessage: 'Updated' },
  sortPublished: { defaultMessage: 'Published' },
  sortManual: { defaultMessage: 'Manual order' },
  sortTree: { defaultMessage: 'Tree order' },
  sortName: { defaultMessage: 'Name' },
  documentType: { defaultMessage: 'Page type' },
  parentPage: { defaultMessage: 'Parent page' },
  includeDescendants: { defaultMessage: 'Include pages below' },
})

/** The English text of `messages` for schema exports; the lib build strips `defaultMessage`. */
export const DEFAULT_LABELS = {
  filters: 'Filters',
  includeBelow: 'Include items below',
  order: 'Order',
  direction: 'Direction',
  ascending: 'Ascending',
  descending: 'Descending',
  numberOfItems: 'Number of items',
  items: 'Items',
  sortCreation: 'Creation order',
  sortCreated: 'Created',
  sortUpdated: 'Updated',
  sortPublished: 'Published',
  sortManual: 'Manual order',
  sortTree: 'Tree order',
  sortName: 'Name',
  documentType: 'Page type',
  parentPage: 'Parent page',
  includeDescendants: 'Include pages below',
} satisfies Record<keyof typeof messages, string>

// #region snippet
import { defineLookup, field } from '@rblocks/core/schema'

export const hotels = defineLookup({ name: 'hotels', value: field.string() })

export const hotel = field.lookup(hotels, {
  label: 'Hotel',
  searchPrompt: 'Search by hotel or place, e.g. "Crete"',
})
export const shortlist = field.lookup(hotels, {
  label: 'Shortlist',
  multiple: true,
})
// #endregion snippet

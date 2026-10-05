// #region snippet
import { defineLookup, field } from '@rblocks/core/schema'

export const seasons = defineLookup({
  name: 'seasons',
  value: field.string(),
  mode: 'list',
})

export const rooms = defineLookup({
  name: 'rooms',
  value: field.number().int(),
  mode: 'tree',
})

export const season = field.lookup(seasons, { label: 'Season' })
export const room = field.lookup(rooms, { label: 'Room' })
export const roomOptions = field.lookup(rooms, {
  label: 'Room options',
  multiple: true,
})
// #endregion snippet

import { defineLookup, field } from '@rblocks/core/schema'

export const hotelsLookup = defineLookup({
  name: 'hotels',
  value: field.string(),
})

export const seasonsLookup = defineLookup({
  name: 'seasons',
  value: field.string(),
  mode: 'list',
})

export const roomsLookup = defineLookup({
  name: 'rooms',
  value: field.number().int(),
  mode: 'tree',
})

export const perksLookup = defineLookup({
  name: 'perks',
  value: field.string(),
  mode: 'tree',
})

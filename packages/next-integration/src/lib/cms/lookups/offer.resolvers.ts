import { defineLookupResolver, flattenLookupTree } from '@rblocks/core/schema'

import type { Hotel } from '@/lib/mock-api/hotels'
import type { Category } from '@/lib/mock-api/offers'

import { getHotels, hotelThumbnail, searchHotels } from '@/lib/mock-api/hotels'
import {
  fetchPerkCategories,
  fetchRoomCategories,
  fetchSeasons,
} from '@/lib/mock-api/offers'

import {
  hotelsLookup,
  perksLookup,
  roomsLookup,
  seasonsLookup,
} from './offer.lookups'

function categoryOptions<Id>(categories: readonly Category<Id>[]) {
  return flattenLookupTree(categories, {
    children: (node) => node.children,
    option: (node) => ({
      value: node.id,
      label: node.name,
      selectable: !node.children,
    }),
  })
}

function hotelOption(hotel: Hotel) {
  return {
    value: hotel.id,
    label: hotel.name,
    description: `${hotel.location} · ${hotel.rooms} rooms`,
    image: hotelThumbnail(hotel),
  }
}

export const hotelsResolver = defineLookupResolver(hotelsLookup, {
  search: async (query, context) =>
    (await searchHotels(query, context)).map((hotel) => hotelOption(hotel)),
  resolve: async (ids, context) =>
    (await getHotels(ids, context)).map((hotel) => hotelOption(hotel)),
})

export const seasonsResolver = defineLookupResolver(seasonsLookup, {
  list: async (context) =>
    (await fetchSeasons(context)).map((season) => ({
      value: season.id,
      label: season.name,
      description: season.months,
    })),
})

export const roomsResolver = defineLookupResolver(roomsLookup, {
  list: async (context) => categoryOptions(await fetchRoomCategories(context)),
})

export const perksResolver = defineLookupResolver(perksLookup, {
  list: async (context) => categoryOptions(await fetchPerkCategories(context)),
})

export const offerLookups = [
  hotelsResolver,
  seasonsResolver,
  roomsResolver,
  perksResolver,
]

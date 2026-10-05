// #region snippet
import {
  defineLookup,
  defineLookupResolver,
  field,
  flattenLookupTree,
} from '@rblocks/core/schema'

const hotels = defineLookup({ name: 'hotels', value: field.string() })
const rooms = defineLookup({
  name: 'rooms',
  value: field.number().int(),
  mode: 'tree',
})

interface Hotel {
  id: string
  name: string
  city: string
}

declare function searchHotels(query: string, limit: number): Promise<Hotel[]>
declare function getHotels(ids: string[]): Promise<Hotel[]>

interface Category {
  id: number
  title: string
  rooms?: Category[]
}

declare function fetchRoomCategories(): Promise<Category[]>

const toOption = (hotel: Hotel) => ({
  value: hotel.id,
  label: hotel.name,
  description: hotel.city,
})

export const hotelsResolver = defineLookupResolver(hotels, {
  search: async (query, { limit }) =>
    (await searchHotels(query, limit)).map((hotel) => toOption(hotel)),
  resolve: async (ids) =>
    (await getHotels(ids)).map((hotel) => toOption(hotel)),
})

export const roomsResolver = defineLookupResolver(rooms, {
  list: async () =>
    flattenLookupTree(await fetchRoomCategories(), {
      children: (node) => node.rooms,
      option: (node) => ({
        value: node.id,
        label: node.title,
        selectable: !node.rooms,
      }),
    }),
})
// #endregion snippet

import { searchHotels } from '@rblocks/next-integration/mock-api/hotels'
import {
  type Category,
  fetchPerkCategories,
  fetchRoomCategories,
  fetchSeasons,
} from '@rblocks/next-integration/mock-api/offers'

/** The lookup ids offer cards may reference, as the app's offer lookups list them. */
export interface OfferCatalog {
  hotels: readonly string[]
  seasons: readonly string[]
  rooms: readonly number[]
  perks: readonly string[]
}

function leaves<Id>(categories: readonly Category<Id>[]): Id[] {
  return categories.flatMap((category) =>
    category.children ? leaves(category.children) : [category.id],
  )
}

export async function loadOfferCatalog(): Promise<OfferCatalog> {
  const [hotels, seasons, rooms, perks] = await Promise.all([
    searchHotels('', { limit: 100 }),
    fetchSeasons(),
    fetchRoomCategories(),
    fetchPerkCategories(),
  ])
  return {
    hotels: hotels.map((hotel) => hotel.id),
    seasons: seasons.map((season) => season.id),
    rooms: leaves(rooms),
    perks: leaves(perks),
  }
}

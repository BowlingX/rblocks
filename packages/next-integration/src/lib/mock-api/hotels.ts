import { respond } from './latency'

const LATENCY_MS = 250

export interface Hotel {
  id: string
  name: string
  location: string
  rooms: number
  nightlyRate: number
  colors: readonly [string, string]
}

const HOTELS: Hotel[] = [
  {
    id: 'caldera',
    name: 'Adonis Caldera Suites',
    location: 'Oia, Santorini',
    rooms: 24,
    nightlyRate: 420,
    colors: ['#f4a261', '#2a9d8f'],
  },
  {
    id: 'elounda',
    name: 'Adonis Elounda Bay',
    location: 'Elounda, Crete',
    rooms: 86,
    nightlyRate: 210,
    colors: ['#48cae4', '#023e8a'],
  },
  {
    id: 'blue',
    name: 'Adonis Blue',
    location: 'Psarou, Mykonos',
    rooms: 40,
    nightlyRate: 360,
    colors: ['#90e0ef', '#0077b6'],
  },
  {
    id: 'riviera',
    name: 'Adonis Riviera',
    location: 'Vouliagmeni, Athens',
    rooms: 120,
    nightlyRate: 179,
    colors: ['#ffd6a5', '#e76f51'],
  },
  {
    id: 'palazzo',
    name: 'Adonis Palazzo',
    location: 'San Marco, Venice',
    rooms: 32,
    nightlyRate: 390,
    colors: ['#e9c46a', '#9c6644'],
  },
  {
    id: 'corfu',
    name: 'Adonis Old Port',
    location: 'Corfu Town, Corfu',
    rooms: 48,
    nightlyRate: 189,
    colors: ['#b7e4c7', '#2d6a4f'],
  },
  {
    id: 'chania',
    name: 'Adonis Chania Harbour',
    location: 'Chania, Crete',
    rooms: 36,
    nightlyRate: 198,
    colors: ['#cdb4db', '#5e548e'],
  },
  {
    id: 'lindos',
    name: 'Adonis Lindos',
    location: 'Lindos, Rhodes',
    rooms: 52,
    nightlyRate: 215,
    colors: ['#fefae0', '#bc6c25'],
  },
  {
    id: 'naxos',
    name: 'Adonis Naxos Dunes',
    location: 'Plaka, Naxos',
    rooms: 28,
    nightlyRate: 165,
    colors: ['#fae1dd', '#e5989b'],
  },
  {
    id: 'hydra',
    name: 'Adonis Hydra House',
    location: 'Hydra Port, Hydra',
    rooms: 14,
    nightlyRate: 230,
    colors: ['#a8dadc', '#1d3557'],
  },
]

const byId = new Map(HOTELS.map((hotel) => [hotel.id, hotel]))

/** A gradient tile per hotel, inlined so the catalog works offline. */
export function hotelThumbnail(hotel: Hotel) {
  const [from, to] = hotel.colors
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="32" height="32" fill="url(#g)"/></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export function hotelById(id: string) {
  return byId.get(id)
}

export function searchHotels(
  query: string,
  { limit, signal }: { limit: number; signal?: AbortSignal },
) {
  const needle = query.trim().toLowerCase()
  const found = HOTELS.filter((hotel) =>
    `${hotel.name} ${hotel.location}`.toLowerCase().includes(needle),
  )
  return respond(found.slice(0, limit), LATENCY_MS, signal)
}

export function getHotels(
  ids: readonly string[],
  { signal }: { signal?: AbortSignal } = {},
) {
  const found = ids.flatMap((id) => {
    const hotel = byId.get(id)
    return hotel ? [hotel] : []
  })
  return respond(found, LATENCY_MS, signal)
}

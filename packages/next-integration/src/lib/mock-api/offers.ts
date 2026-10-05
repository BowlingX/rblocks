import { hotelById } from './hotels'
import { respond } from './latency'

const LATENCY_MS = 150

interface Season {
  id: string
  name: string
  months: string
  multiplier: number
}

/** A catalog node; nodes with children only group others. */
export interface Category<Id> {
  id: Id
  name: string
  multiplier?: number
  children?: Category<Id>[]
}

const SEASONS: Season[] = [
  {
    id: 'low',
    name: 'Low season',
    months: 'November to March',
    multiplier: 0.8,
  },
  {
    id: 'shoulder',
    name: 'Shoulder season',
    months: 'April to June, September and October',
    multiplier: 1,
  },
  {
    id: 'high',
    name: 'High season',
    months: 'July and August',
    multiplier: 1.3,
  },
  {
    id: 'peak',
    name: 'Peak',
    months: 'Christmas and Easter weeks',
    multiplier: 1.6,
  },
]

const ROOM_CATEGORIES: Category<number>[] = [
  {
    id: 1,
    name: 'Rooms',
    children: [
      { id: 11, name: 'Deluxe sea view', multiplier: 1 },
      { id: 12, name: 'Superior garden', multiplier: 0.9 },
    ],
  },
  {
    id: 2,
    name: 'Suites',
    children: [
      { id: 21, name: 'Junior suite', multiplier: 1.4 },
      { id: 22, name: 'Caldera suite', multiplier: 1.8 },
    ],
  },
  {
    id: 3,
    name: 'Villas',
    children: [{ id: 31, name: 'Pool villa', multiplier: 2.4 }],
  },
]

const PERK_CATEGORIES: Category<string>[] = [
  {
    id: 'dining',
    name: 'Dining',
    children: [
      { id: 'dining.breakfast', name: 'Breakfast' },
      { id: 'dining.half-board', name: 'Half board' },
      { id: 'dining.champagne', name: 'Champagne on arrival' },
    ],
  },
  {
    id: 'wellness',
    name: 'Wellness',
    children: [
      { id: 'wellness.spa', name: 'Spa credit' },
      { id: 'wellness.yoga', name: 'Sunrise yoga' },
    ],
  },
  {
    id: 'stay',
    name: 'Stay',
    children: [
      { id: 'stay.transfer', name: 'Airport transfer' },
      { id: 'stay.late-checkout', name: '2 pm checkout' },
    ],
  },
]

function byId<Id>(nodes: readonly Category<Id>[]): Map<Id, Category<Id>> {
  return new Map(
    nodes.flatMap((node) => [
      [node.id, node] as const,
      ...byId(node.children ?? []),
    ]),
  )
}

const rooms = byId(ROOM_CATEGORIES)
const perks = byId(PERK_CATEGORIES)
const seasons = new Map(SEASONS.map((season) => [season.id, season]))

export function fetchSeasons({ signal }: { signal?: AbortSignal } = {}) {
  return respond(SEASONS, LATENCY_MS, signal)
}

export function fetchRoomCategories({ signal }: { signal?: AbortSignal } = {}) {
  return respond(ROOM_CATEGORIES, LATENCY_MS, signal)
}

export function fetchPerkCategories({ signal }: { signal?: AbortSignal } = {}) {
  return respond(PERK_CATEGORIES, LATENCY_MS, signal)
}

export interface OfferInput {
  hotels: readonly string[]
  season: string
  room: number
  perks: readonly string[]
  discount: number
}

export interface OfferQuote {
  /** Cheapest nightly rate across the hotels; null when none is known. */
  from: number | null
  currency: 'EUR'
  perks: string[]
}

function quote({
  hotels,
  season,
  room,
  perks: picked,
  discount,
}: OfferInput): OfferQuote {
  const rates = hotels.flatMap((id) => hotelById(id)?.nightlyRate ?? [])
  const factor =
    (seasons.get(season)?.multiplier ?? 1) *
    (rooms.get(room)?.multiplier ?? 1) *
    (1 - discount / 100)
  return {
    from: rates.length > 0 ? Math.round(Math.min(...rates) * factor) : null,
    currency: 'EUR',
    perks: picked.flatMap((id) => perks.get(id)?.name ?? []),
  }
}

/** Quotes several offers in one call, in input order. */
export function quoteOffers(inputs: readonly OfferInput[]) {
  return respond(
    inputs.map((input) => quote(input)),
    LATENCY_MS,
  )
}

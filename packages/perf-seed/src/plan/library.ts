import { slugify } from '@rblocks/core/internal/editor/create-node/slugify.js'
import { upperFirst } from 'es-toolkit'

import type { SymbolKind } from '#content/symbols.js'

import { times } from '#arrays.js'
import { title } from '#content/text.js'
import { orderKey } from '#order-key.js'

import { type Planner, scaled } from './planner.js'
import {
  ARCHETYPES,
  type Archetype,
  type PlannedPage,
  SEASONS,
} from './site.js'

export interface PlannedFolder {
  key: string
  slug: string
  name: string
  orderKey: string
}

export interface PlannedEntry<K extends string> {
  documentId: string
  folder: string
  slug: string
  name: string
  orderKey: string
  kind: K
  /** The page an entry belongs to, such as a hotel's offers. */
  topic: string | null
}

interface Group<K extends string> {
  folder: string
  kind: K
  names: readonly string[]
  topics?: readonly string[]
}

const STYLES = ['Classic', 'Minimal', 'Editorial', 'Bold', 'Seasonal']

/** Slugs of `names`, numbered where two would collide. */
function slugsOf(names: readonly string[]) {
  const seen = new Map<string, number>()
  return names.map((name) => {
    const slug = slugify(name)
    const count = (seen.get(slug) ?? 0) + 1
    seen.set(slug, count)
    return count === 1 ? slug : `${slug}-${count}`
  })
}

/** Groups may share a folder; entries are numbered within their folder. */
function planLibrary<K extends string>(
  planner: Planner,
  groups: readonly Group<K>[],
) {
  const names = [...new Set(groups.map((group) => group.folder))]
  const folders = names.map((name, i) => ({
    key: name,
    slug: slugify(name),
    name,
    orderKey: orderKey(i),
  }))
  const placed = new Map<string, number>()
  const entries = groups.flatMap((group) => {
    const slugs = slugsOf(group.names)
    const offset = placed.get(group.folder) ?? 0
    placed.set(group.folder, offset + group.names.length)
    return group.names.map((name, i) => ({
      documentId: planner.nextId(),
      folder: group.folder,
      slug: slugs[i]!,
      name,
      orderKey: orderKey(offset + i),
      kind: group.kind,
      topic: group.topics?.[i] ?? null,
    }))
  })
  return { folders, entries }
}

/** Symbols in folders by kind: the layout's header and footer at `layout/header` and `layout/footer`, which the site layout renders, and section symbols pages place, every hotel getting its offers strip. */
export function planSymbols(planner: Planner, hotels: readonly PlannedPage[]) {
  const { faker } = planner
  const hotelOffers = hotels.slice(0, scaled(planner.scale, 200))
  return planLibrary<SymbolKind>(planner, [
    { folder: 'Layout', kind: 'header', names: ['Header'] },
    { folder: 'Layout', kind: 'footer', names: ['Footer'] },
    {
      folder: 'Newsletters',
      kind: 'newsletter',
      names: times(
        scaled(planner.scale, 20),
        () => `Newsletter: ${title(faker)}`,
      ),
    },
    {
      folder: 'Trust badges',
      kind: 'trustBadges',
      names: times(scaled(planner.scale, 20), (i) => `Trust badges ${i + 1}`),
    },
    {
      folder: 'Hotel offers',
      kind: 'offers',
      names: hotelOffers.map((hotel) => `Offers: ${hotel.name}`),
      topics: hotelOffers.map((hotel) => hotel.documentId!),
    },
    {
      folder: 'Seasonal offers',
      kind: 'offers',
      names: times(
        scaled(planner.scale, 54),
        (i) => `${SEASONS[i % SEASONS.length]} offers ${2024 + (i % 3)}`,
      ),
    },
  ])
}

/** A template per archetype and style, in a folder per archetype. */
export function planTemplates(planner: Planner) {
  const styles = STYLES.slice(0, scaled(planner.scale, STYLES.length))
  return planLibrary<Archetype>(
    planner,
    ARCHETYPES.map((archetype) => ({
      folder: `${upperFirst(archetype)} templates`,
      kind: archetype,
      names: styles.map((style) => `${style} ${archetype}`),
    })),
  )
}

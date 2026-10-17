import type { Faker } from '@faker-js/faker'

import { slugify } from '@rblocks/core/internal/editor/create-node/slugify.js'

import { times } from '#arrays.js'
import { sentence } from '#content/text.js'

import { type Planner, scaled } from './planner.js'

export interface PlannedCategory {
  name: string
  slug: string
  description: string
  /** The parent category's name; null at the root. */
  parent: string | null
  depth: number
}

const THEMES = [
  'Island hopping',
  'Food and wine',
  'Wellness',
  'Culture',
  'Adventure',
  'Family',
  'Romance',
  'Sailing',
  'Design',
  'Events',
]

/** Draws until `make` returns a name not used yet. */
function uniqueName(used: Set<string>, make: () => string) {
  for (;;) {
    const name = make()
    if (!used.has(name)) {
      used.add(name)
      return name
    }
  }
}

function category(
  faker: Faker,
  name: string,
  parent: PlannedCategory | null,
): PlannedCategory {
  return {
    name,
    slug: slugify(name),
    description: sentence(faker),
    parent: parent?.name ?? null,
    depth: parent ? parent.depth + 1 : 0,
  }
}

/** A three-level category tree under fixed themes; names are unique across the tree. */
function planCategories(planner: Planner) {
  const { faker } = planner
  const used = new Set(THEMES)
  const roots = THEMES.map((theme) => category(faker, theme, null))
  const children = roots.flatMap((root) =>
    times(scaled(planner.scale, 4), () =>
      category(
        faker,
        uniqueName(
          used,
          () => `${faker.location.city()} ${root.name.toLowerCase()}`,
        ),
        root,
      ),
    ),
  )
  const grandchildren = children.flatMap((parent) =>
    times(scaled(planner.scale, 3), () =>
      category(
        faker,
        uniqueName(used, () => `${parent.name}: ${faker.word.noun()}`),
        parent,
      ),
    ),
  )
  return [...roots, ...children, ...grandchildren]
}

/** The blog collections: a category tree, authors, and how many posts and redirects to write. */
export function planItems(planner: Planner) {
  const { faker } = planner
  return {
    categories: planCategories(planner),
    authors: faker.helpers.uniqueArray(
      faker.person.fullName,
      scaled(planner.scale, 200),
    ),
    posts: scaled(planner.scale, 20_000),
    redirects: scaled(planner.scale, 5000),
  }
}

export type ItemsPlan = ReturnType<typeof planItems>

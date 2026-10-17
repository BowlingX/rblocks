import type { Faker } from '@faker-js/faker'
import type { TypedDocumentNode } from '@graphql-typed-document-node/core'

import type { ActorAt } from '#actors.js'
import type { Api } from '#api.js'
import type { SeedActor } from '#db.js'
import type { PlannedAsset } from '#plan/assets.js'
import type { Archetype, PlannedPage } from '#plan/site.js'
import type { SiteContent } from '#write/content.js'

import { pageLinks } from '#write/content.js'

/** What the timeline's sessions act on, kept in step with the database as they go. */
export interface World {
  api: Api
  actorAt: ActorAt
  team: SeedActor[]
  faker: Faker
  /** The site, drawing on the timeline's own random stream. */
  content: SiteContent
  /** Tree node ids of the pages, by planned page. */
  nodeIds: Map<PlannedPage, string>
  assets: readonly PlannedAsset[]
  trashed: Set<PlannedPage>
  trashedItems: Set<string>
  trashedAssets: Set<PlannedAsset>
  /** Variants deleted along the way; their ids stay in the page's list so order keys never repeat. */
  deletedVariants: Set<string>
  scale: number
  /** Launches the whole site in one publish. */
  singleLaunch: boolean
  /** A counter for slugs and emails that must not repeat. */
  next: () => number
}

export function createWorld(
  fields: Omit<
    World,
    'trashed' | 'trashedItems' | 'trashedAssets' | 'deletedVariants' | 'next'
  >,
): World {
  let counter = 0
  return {
    ...fields,
    trashed: new Set(),
    trashedItems: new Set(),
    trashedAssets: new Set(),
    deletedVariants: new Set(),
    next: () => ++counter,
  }
}

function isLive(world: World, page: PlannedPage) {
  return Boolean(page.documentId) && !world.trashed.has(page)
}

/** Live pages, of the given archetypes when any are named. */
export function livePages(world: World, ...archetypes: readonly Archetype[]) {
  return world.content.pages.filter(
    (page) =>
      isLive(world, page) &&
      (archetypes.length === 0 || archetypes.includes(page.archetype!)),
  )
}

/** Pages without live children, which can move or go to the trash alone. */
export function leafPages(world: World, ...archetypes: readonly Archetype[]) {
  return livePages(world, ...archetypes).filter(
    (page) => !page.children.some((child) => isLive(world, child)),
  )
}

export function pick<T>(world: World, items: Iterable<T>, count: number) {
  const list = [...items]
  return world.faker.helpers.arrayElements(list, Math.min(count, list.length))
}

/** The site's content without what sits in the trash, as an editor's pickers offer it. */
export function liveContent(world: World): SiteContent {
  const { content } = world
  const trashedAssets = new Set([...world.trashedAssets].map(({ id }) => id))
  return {
    ...content,
    images: content.images.filter((id) => !trashedAssets.has(id)),
    items: {
      ...content.items,
      posts: content.items.posts.filter((id) => !world.trashedItems.has(id)),
    },
    linkable: (page) => !world.trashed.has(page),
  }
}

export function siteLinks(world: World) {
  return pageLinks(livePages(world))
}

export function publisherAt(world: World, index: number) {
  const publishers = world.team.filter((actor) => actor.role !== 'user')
  return publishers[index % publishers.length]!
}

/** The world with writes rotating over publishers only, for changes to live content. */
export function asPublishers(world: World): World {
  return { ...world, actorAt: (index) => publisherAt(world, index) }
}

/** Runs `document` once per target, as the rotating team would, then `after` for that target. */
export async function eachAs<T, TVariables>(
  world: World,
  targets: readonly T[],
  document: TypedDocumentNode<unknown, TVariables>,
  variables: (target: T) => TVariables,
  after?: (target: T) => void,
) {
  for (const [index, target] of targets.entries()) {
    await world.api.as(world.actorAt(index))(document, variables(target))
    after?.(target)
  }
}

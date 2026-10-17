import type { Faker } from '@faker-js/faker'

import { itemReference } from '@rblocks/core/fields'
import { slugify } from '@rblocks/core/internal/editor/create-node/slugify.js'

import type { ActorAt } from '#actors.js'
import type { Api, Run } from '#api.js'
import type { PageLink } from '#content/richtext.js'
import type { ItemsPlan, PlannedCategory } from '#plan/items.js'

import { times } from '#arrays.js'
import { randomImage } from '#content/blocks.js'
import { body, linkTo } from '#content/richtext.js'
import { title } from '#content/text.js'
import { graphql } from '#gql/gql.js'

const IMPORT_BATCH = 2000
const PAGE_SIZE = 500
const POST_IDS = 1000

export const ImportItems = graphql(`
  mutation SeedImportCollectionItems($collection: String!, $items: JSON!) {
    importCollectionItems(input: { pCollection: $collection, pItems: $items }) {
      result
    }
  }
`)

const ListItems = graphql(`
  query SeedListCollectionItems(
    $collection: String!
    $first: Int!
    $after: UUID
  ) {
    collectionItemsList(
      pCollection: $collection
      pPublished: false
      pFirst: $first
      pAfter: $after
    ) {
      rowId
      draftTitle
    }
  }
`)

export interface ItemIds {
  /** Category ids by name. */
  categories: Map<string, string>
  authors: string[]
  posts: string[]
}

interface ItemSources {
  pages: readonly PageLink[]
  images: readonly string[]
}

/** Imports `count` items made by `make`, building each batch only when it is sent. */
async function importAll(
  api: Api,
  actorAt: ActorAt,
  collection: string,
  count: number,
  make: (index: number) => object,
) {
  for (let start = 0; start < count; start += IMPORT_BATCH) {
    const items = times(Math.min(IMPORT_BATCH, count - start), (i) =>
      make(start + i),
    )
    await api.as(actorAt(start / IMPORT_BATCH))(ImportItems, {
      collection,
      items,
    })
  }
}

async function itemPage(run: Run, collection: string, after: string | null) {
  const { collectionItemsList } = await run(ListItems, {
    collection,
    first: PAGE_SIZE,
    after,
  })
  return (collectionItemsList ?? []).filter((item) => item !== null)
}

type ListedItem = Awaited<ReturnType<typeof itemPage>>[number]

/** Item ids with their titles, read page by page through the list API. */
async function listItems(
  run: Run,
  collection: string,
  limit = Infinity,
  after: string | null = null,
): Promise<ListedItem[]> {
  const page = await itemPage(run, collection, after)
  const last = page.at(-1)
  if (!last || page.length < PAGE_SIZE || page.length >= limit) return page
  return [
    ...page,
    ...(await listItems(run, collection, limit - page.length, last.rowId)),
  ]
}

async function importCategories(
  api: Api,
  actorAt: ActorAt,
  categories: readonly PlannedCategory[],
) {
  const ids = new Map<string, string>()
  const depths = Math.max(...categories.map((category) => category.depth)) + 1
  for (let depth = 0; depth < depths; depth++) {
    const level = categories.filter((category) => category.depth === depth)
    await importAll(api, actorAt, 'categories', level.length, (i) => {
      const category = level[i]!
      return {
        name: category.name,
        slug: category.slug,
        description: category.description,
        parent: category.parent
          ? itemReference('categories', ids.get(category.parent)!)
          : null,
      }
    })
    for (const item of await listItems(api.as(actorAt(depth)), 'categories')) {
      ids.set(item.draftTitle!, item.rowId)
    }
  }
  return ids
}

function maybeAsset(
  faker: Faker,
  images: readonly string[],
  probability: number,
) {
  return faker.datatype.boolean(probability) ? randomImage(faker, images) : null
}

function author(faker: Faker, name: string, images: readonly string[]) {
  const avatar = maybeAsset(faker, images, 0.6)
  return { name, ...(avatar && { avatar }) }
}

export function post(
  faker: Faker,
  index: number,
  refs: { categories: readonly string[]; authors: readonly string[] },
  sources: ItemSources,
) {
  const name = title(faker)
  const cover = maybeAsset(faker, sources.images, 0.7)
  return {
    title: name,
    slug: `${slugify(name)}-${index + 1}`,
    date: faker.date.past({ years: 6 }).toISOString().slice(0, 10),
    featured: faker.datatype.boolean(0.05),
    category: itemReference(
      'categories',
      faker.helpers.arrayElement(refs.categories),
    ),
    author: itemReference('authors', faker.helpers.arrayElement(refs.authors)),
    ...(cover && { cover }),
    content: body(faker, {
      sections: faker.number.int({ min: 2, max: 6 }),
      links: sources.pages,
      images: sources.images,
    }),
  }
}

function redirect(faker: Faker, index: number, pages: readonly PageLink[]) {
  const page = faker.helpers.arrayElement(pages)
  return {
    source: `/archive/${slugify(title(faker))}-${index + 1}`,
    target: linkTo(page),
    permanent: faker.datatype.boolean(0.8),
  }
}

/**
 * The blog collections through the import API, which validates every item against the collection
 * schema. Categories go one level at a time so children can reference their parents.
 */
export async function importItems(
  api: Api,
  actorAt: ActorAt,
  plan: ItemsPlan,
  sources: ItemSources,
  faker: Faker,
): Promise<ItemIds> {
  const categories = await importCategories(api, actorAt, plan.categories)
  await importAll(api, actorAt, 'authors', plan.authors.length, (i) =>
    author(faker, plan.authors[i]!, sources.images),
  )
  const authors = (await listItems(api.as(actorAt(0)), 'authors')).map(
    (item) => item.rowId,
  )
  const refs = { categories: [...categories.values()], authors }
  await importAll(api, actorAt, 'posts', plan.posts, (i) =>
    post(faker, i, refs, sources),
  )
  await importAll(api, actorAt, 'redirects', plan.redirects, (i) =>
    redirect(faker, i, sources.pages),
  )
  const posts = await listItems(api.as(actorAt(0)), 'posts', POST_IDS)
  return { categories, authors, posts: posts.map((item) => item.rowId) }
}

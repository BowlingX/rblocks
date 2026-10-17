import { times } from '#arrays.js'
import { DescribeAsset } from '#bootstrap/originals.js'
import { title } from '#content/text.js'
import { graphql } from '#gql/gql.js'
import { ImportItems, post } from '#write/items.js'

import { eachAs, liveContent, pick, siteLinks, type World } from './world.js'

const UpdateItem = graphql(`
  mutation SeedUpdateCollectionItem($input: UpdateCollectionItemInput!) {
    updateCollectionItem(input: $input) {
      clientMutationId
    }
  }
`)

const DeleteItem = graphql(`
  mutation SeedDeleteCollectionItem($input: DeleteCollectionItemInput!) {
    deleteCollectionItem(input: $input) {
      clientMutationId
    }
  }
`)

const RestoreItem = graphql(`
  mutation SeedRestoreCollectionItem($input: RestoreCollectionItemInput!) {
    restoreCollectionItem(input: $input) {
      clientMutationId
    }
  }
`)

const DeleteAsset = graphql(`
  mutation SeedDeleteAssetNode($input: DeleteAssetNodeInput!) {
    deleteAssetNode(input: $input) {
      clientMutationId
    }
  }
`)

const RestoreAsset = graphql(`
  mutation SeedRestoreAssetNode($input: RestoreDeletedAssetNodeInput!) {
    restoreDeletedAssetNode(input: $input) {
      clientMutationId
    }
  }
`)

/** Post numbers past the initial import's, so new slugs never collide. */
const LATER_POSTS = 1_000_000

/** What new post content may reference, gathered once per activity. */
function postSources(world: World) {
  const { items, images } = liveContent(world)
  return {
    refs: {
      categories: [...items.categories.values()],
      authors: items.authors,
    },
    sources: { pages: siteLinks(world), images },
  }
}

function postData(
  world: World,
  { refs, sources }: ReturnType<typeof postSources>,
) {
  return post(world.faker, LATER_POSTS + world.next(), refs, sources)
}

export function addPosts(world: World, count: number) {
  const sources = postSources(world)
  return world.api.as(world.actorAt(world.next()))(ImportItems, {
    collection: 'posts',
    items: times(count, () => postData(world, sources)),
  })
}

function livePosts(world: World, count: number) {
  const live = world.content.items.posts.filter(
    (id) => !world.trashedItems.has(id),
  )
  return pick(world, live, count)
}

function liveAssets(world: World, count: number) {
  const live = world.assets.filter((asset) => !world.trashedAssets.has(asset))
  return pick(world, live, count)
}

/** Rewrites of existing posts; no revision, as the last write wins. */
export function editPosts(world: World, count: number) {
  const sources = postSources(world)
  return eachAs(world, livePosts(world, count), UpdateItem, (id) => ({
    input: { pId: id, pData: postData(world, sources) },
  }))
}

export function trashPosts(world: World, count: number) {
  return eachAs(
    world,
    livePosts(world, count),
    DeleteItem,
    (id) => ({ input: { pId: id } }),
    (id) => world.trashedItems.add(id),
  )
}

export function restorePosts(world: World, count: number) {
  return eachAs(
    world,
    pick(world, world.trashedItems, count),
    RestoreItem,
    (id) => ({ input: { pId: id } }),
    (id) => world.trashedItems.delete(id),
  )
}

export function describeAssets(world: World, count: number) {
  return eachAs(world, liveAssets(world, count), DescribeAsset, (asset) => ({
    input: {
      pAssetId: asset.id,
      pAltText: title(world.faker),
      pTags: [...asset.tags, world.faker.word.noun()],
      pCustomMetadata: { copyright: world.faker.company.name() },
    },
  }))
}

export function trashAssets(world: World, count: number) {
  return eachAs(
    world,
    liveAssets(world, count),
    DeleteAsset,
    (asset) => ({ input: { pNodeId: asset.nodeId } }),
    (asset) => world.trashedAssets.add(asset),
  )
}

export function restoreAssets(world: World, count: number) {
  return eachAs(
    world,
    pick(world, world.trashedAssets, count),
    RestoreAsset,
    (asset) => ({ input: { pNodeId: asset.nodeId } }),
    (asset) => world.trashedAssets.delete(asset),
  )
}

import { nextOrderIndex } from '@rblocks/core/cms/tree-order'
import { linkMarker } from '@rblocks/core/fields'
import { slugify } from '@rblocks/core/internal/editor/create-node/slugify.js'

import { blankDocument } from '#content/document.js'
import { title } from '#content/text.js'
import { graphql } from '#gql/gql.js'
import { type Archetype, type PlannedPage, slugPathOf } from '#plan/site.js'
import { uuid7 } from '#random.js'
import { pageState, storeDocuments } from '#write/content.js'
import { CreatePage } from '#write/trees.js'

import {
  eachAs,
  leafPages,
  liveContent,
  livePages,
  pick,
  siteLinks,
  type World,
} from './world.js'

const MoveNode = graphql(`
  mutation SeedMoveTreeNode($input: MoveTreeNodeInput!) {
    moveTreeNode(input: $input) {
      clientMutationId
    }
  }
`)

const RenameSlug = graphql(`
  mutation SeedRenameTreeNodeSlug($input: RenameTreeNodeSlugInput!) {
    renameTreeNodeSlug(input: $input) {
      clientMutationId
    }
  }
`)

const RenameName = graphql(`
  mutation SeedRenameTreeNodeName($input: RenameTreeNodeNameInput!) {
    renameTreeNodeName(input: $input) {
      clientMutationId
    }
  }
`)

const DeleteNode = graphql(`
  mutation SeedDeleteTreeNode($input: DeleteTreeNodeInput!) {
    deleteTreeNode(input: $input) {
      clientMutationId
    }
  }
`)

const RestoreNode = graphql(`
  mutation SeedRestoreTreeNode($input: RestoreDeletedTreeNodeInput!) {
    restoreDeletedTreeNode(input: $input) {
      clientMutationId
    }
  }
`)

const CreateRedirect = graphql(`
  mutation SeedCreateRedirect($data: JSON!) {
    createCollectionItem(input: { pCollection: "redirects", pData: $data }) {
      clientMutationId
    }
  }
`)

const DISPOSABLE: Archetype[] = [
  'campaign',
  'hotelSection',
  'experience',
  'listing',
]

function nodeId(world: World, page: PlannedPage) {
  return world.nodeIds.get(page)!
}

function relink(page: PlannedPage, parent: PlannedPage | null, slug: string) {
  page.slug = slug
  page.slugPath = slugPathOf(parent?.prefix ?? '', slug)
  page.prefix = page.slugPath
}

function lastOrderKey(parent: PlannedPage) {
  return nextOrderIndex(parent.children.map((child) => child.orderKey))
}

/** Editors rework existing pages; the collaboration server stores each change. */
export function editPages(world: World, count: number) {
  const site = siteLinks(world)
  const content = liveContent(world)
  return storeDocuments(
    world.actorAt,
    pick(world, livePages(world), count),
    (page) => pageState(content, page, site),
  )
}

function plannedChild(world: World, parent: PlannedPage, name: string) {
  const page: PlannedPage = {
    documentId: uuid7(world.faker, Date.now()),
    parent,
    slug: null,
    slugPath: null,
    prefix: '',
    name,
    orderKey: lastOrderKey(parent),
    archetype: 'campaign',
    children: [],
    topic: null,
    variantIds: [],
  }
  relink(page, parent, `${slugify(name)}-${world.next()}`)
  return page
}

/** Creates one campaign page, from a template three times in ten; returns it when it still needs content. */
async function createCampaignPage(
  world: World,
  folder: PlannedPage,
  index: number,
) {
  const page = plannedChild(world, folder, title(world.faker))
  const template = world.faker.datatype.boolean(0.3)
    ? world.faker.helpers.arrayElement(world.content.templates)
    : null
  const source = template
    ? { pTemplateId: template.documentId }
    : { pData: blankDocument('page'), pType: 'page' }
  const { createPageWithDocument } = await world.api.as(world.actorAt(index))(
    CreatePage,
    {
      input: {
        pDocumentId: page.documentId,
        pSlug: page.slug,
        pName: page.name,
        pOrderIndex: page.orderKey,
        pParentId: nodeId(world, folder),
        ...source,
      },
    },
  )
  world.nodeIds.set(page, createPageWithDocument!.result!.rowId)
  folder.children.push(page)
  world.content.pages.push(page)
  return template ? [] : [page]
}

/** New campaign pages in the latest campaign folder; template pages bring their content along. */
export async function addPages(world: World, count: number) {
  const folder = world.content.pages.findLast((page) =>
    page.name.startsWith('Campaigns '),
  )!
  const created: PlannedPage[] = []
  for (let index = 0; index < count; index++) {
    created.push(...(await createCampaignPage(world, folder, index)))
  }
  const site = siteLinks(world)
  const content = liveContent(world)
  await storeDocuments(world.actorAt, created, (page) =>
    pageState(content, page, site),
  )
}

function moveTargets(themes: readonly PlannedPage[], page: PlannedPage) {
  return themes.filter(
    (theme) =>
      theme !== page.parent &&
      !theme.children.some((child) => child.slug === page.slug),
  )
}

/** Experiences move to another theme that has no page with their slug. */
export async function movePages(world: World, count: number) {
  const themes = livePages(world, 'listing').filter(
    (page) => page.parent?.name === 'Experiences',
  )
  const candidates = leafPages(world, 'experience')
    .map((page) => ({ page, targets: moveTargets(themes, page) }))
    .filter(({ targets }) => targets.length > 0)
  for (const [index, { page, targets }] of pick(
    world,
    candidates,
    count,
  ).entries()) {
    const target = world.faker.helpers.arrayElement(targets)
    page.orderKey = lastOrderKey(target)
    await world.api.as(world.actorAt(index))(MoveNode, {
      input: {
        pNodeId: nodeId(world, page),
        pNewParentId: nodeId(world, target),
        pNewOrderIndex: page.orderKey,
      },
    })
    page.parent!.children.splice(page.parent!.children.indexOf(page), 1)
    target.children.push(page)
    page.parent = target
    relink(page, target, page.slug!)
  }
}

/** Slug changes, each with a permanent redirect from the old path as editors add them. */
export async function renameSlugs(world: World, count: number) {
  for (const [index, page] of pick(
    world,
    leafPages(world, ...DISPOSABLE),
    count,
  ).entries()) {
    const run = world.api.as(world.actorAt(index))
    const oldPath = page.slugPath!
    const slug = `${page.slug!.replace(/-\d+$/u, '')}-${world.next()}`
    await run(RenameSlug, {
      input: { pNodeId: nodeId(world, page), pNewSlug: slug },
    })
    relink(page, page.parent, slug)
    await run(CreateRedirect, {
      data: {
        source: `/${oldPath}`,
        target: linkMarker(page.documentId!, page.slugPath!),
        permanent: true,
      },
    })
  }
}

export function renameNames(world: World, count: number) {
  const pages = pick(world, livePages(world, ...DISPOSABLE), count)
  return eachAs(world, pages, RenameName, (page) => {
    page.name = title(world.faker)
    return { input: { pNodeId: nodeId(world, page), pNewName: page.name } }
  })
}

/** Pages go to the trash, where the cleanup later restores some. */
export function trashPages(world: World, count: number) {
  return eachAs(
    world,
    pick(world, leafPages(world, ...DISPOSABLE), count),
    DeleteNode,
    (page) => ({ input: { pNodeId: nodeId(world, page) } }),
    (page) => world.trashed.add(page),
  )
}

export function restorePages(world: World, count: number) {
  const restorable = [...world.trashed].filter(
    (page) => page.parent === null || !world.trashed.has(page.parent),
  )
  return eachAs(
    world,
    pick(world, restorable, count),
    RestoreNode,
    (page) => ({ input: { pNodeId: nodeId(world, page) } }),
    (page) => world.trashed.delete(page),
  )
}

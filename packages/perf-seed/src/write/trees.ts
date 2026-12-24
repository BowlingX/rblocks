import type { ActorAt } from '#actors.js'
import type { Api, Run } from '#api.js'
import type { PlannedEntry, PlannedFolder } from '#plan/library.js'
import type { PlannedPage } from '#plan/site.js'

import { graphql } from '#gql/gql.js'

export const CreatePage = graphql(`
  mutation SeedCreatePage($input: CreatePageInput!) {
    createPage(input: $input) {
      id
    }
  }
`)

const AddPageFolder = graphql(`
  mutation SeedAddPageFolder($input: AddTreeNodeInput!) {
    addTreeNode(input: $input) {
      result {
        rowId
      }
    }
  }
`)

const AddSymbolFolder = graphql(`
  mutation SeedAddSymbolFolder($input: AddSymbolNodeInput!) {
    addSymbolNode(input: $input) {
      result {
        rowId
      }
    }
  }
`)

const CreateSymbol = graphql(`
  mutation SeedCreateSymbol($input: CreateSymbolInput!) {
    createSymbol(input: $input) {
      id
    }
  }
`)

const AddTemplateFolder = graphql(`
  mutation SeedAddTemplateFolder($input: AddTemplateNodeInput!) {
    addTemplateNode(input: $input) {
      result {
        rowId
      }
    }
  }
`)

const CreateTemplate = graphql(`
  mutation SeedCreateTemplate($input: CreateTemplateInput!) {
    createTemplate(input: $input) {
      id
    }
  }
`)

async function createPage(
  api: Api,
  actorAt: ActorAt,
  index: number,
  page: PlannedPage,
  parentId: string | null,
) {
  const run = api.as(actorAt(index))
  if (!page.documentId) {
    const { addTreeNode } = await run(AddPageFolder, {
      input: {
        pParentId: parentId,
        pName: page.name,
        pOrderIndex: page.orderKey,
        pNodeType: 'folder',
      },
    })
    return addTreeNode!.result!.rowId
  }
  const { createPage: created } = await run(CreatePage, {
    input: {
      parentId,
      name: page.name,
      orderIndex: page.orderKey,
      documentId: page.documentId,
      slug: page.slug!,
      type: 'page',
    },
  })
  return created!.id
}

/** Creates the page tree as editors would, parents first; returns the tree node id of every planned node. */
export async function createPages(
  api: Api,
  actorAt: ActorAt,
  pages: readonly PlannedPage[],
) {
  const nodeIds = new Map<PlannedPage, string>()
  for (const [index, page] of pages.entries()) {
    const parentId = page.parent ? nodeIds.get(page.parent)! : null
    nodeIds.set(page, await createPage(api, actorAt, index, page, parentId))
  }
  return nodeIds
}

interface FolderInput {
  pSlug: string
  pName: string
  pOrderIndex: string
  pNodeType: 'folder'
}

interface LibraryWriter {
  folder: (run: Run, input: FolderInput) => Promise<string>
  entry: (
    run: Run,
    entry: PlannedEntry<string>,
    parentId: string,
  ) => Promise<unknown>
}

function entryInput(entry: PlannedEntry<string>, parentId: string) {
  return {
    documentId: entry.documentId,
    name: entry.name,
    slug: entry.slug,
    parentId,
    orderIndex: entry.orderKey,
  }
}

const SYMBOLS: LibraryWriter = {
  folder: async (run, input) =>
    (await run(AddSymbolFolder, { input })).addSymbolNode!.result!.rowId,
  entry: (run, entry, parentId) =>
    run(CreateSymbol, { input: entryInput(entry, parentId) }),
}

const TEMPLATES: LibraryWriter = {
  folder: async (run, input) =>
    (await run(AddTemplateFolder, { input })).addTemplateNode!.result!.rowId,
  entry: (run, entry, parentId) =>
    run(CreateTemplate, {
      input: { ...entryInput(entry, parentId), type: 'page' },
    }),
}

interface LibraryPlan {
  folders: readonly PlannedFolder[]
  entries: readonly PlannedEntry<string>[]
}

async function createLibrary(
  api: Api,
  actorAt: ActorAt,
  plan: LibraryPlan,
  writer: LibraryWriter,
) {
  const folderIds = new Map<string, string>()
  for (const [index, folder] of plan.folders.entries()) {
    const id = await writer.folder(api.as(actorAt(index)), {
      pSlug: folder.slug,
      pName: folder.name,
      pOrderIndex: folder.orderKey,
      pNodeType: 'folder',
    })
    folderIds.set(folder.key, id)
  }
  for (const [index, entry] of plan.entries.entries()) {
    await writer.entry(
      api.as(actorAt(index)),
      entry,
      folderIds.get(entry.folder)!,
    )
  }
}

export function createSymbols(api: Api, actorAt: ActorAt, plan: LibraryPlan) {
  return createLibrary(api, actorAt, plan, SYMBOLS)
}

export function createTemplates(api: Api, actorAt: ActorAt, plan: LibraryPlan) {
  return createLibrary(api, actorAt, plan, TEMPLATES)
}

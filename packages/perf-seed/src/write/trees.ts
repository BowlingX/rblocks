import type { ActorAt } from '#actors.js'
import type { Api, Run } from '#api.js'
import type { PlannedEntry, PlannedFolder } from '#plan/library.js'
import type { PlannedPage } from '#plan/site.js'

import { blankDocument } from '#content/document.js'
import { graphql } from '#gql/gql.js'

export const CreatePage = graphql(`
  mutation SeedCreatePage($input: CreatePageWithDocumentInput!) {
    createPageWithDocument(input: $input) {
      result {
        rowId
      }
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
  mutation SeedCreateSymbol($input: CreateSymbolWithDocumentInput!) {
    createSymbolWithDocument(input: $input) {
      result {
        rowId
      }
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
  mutation SeedCreateTemplate($input: CreateTemplateWithDocumentInput!) {
    createTemplateWithDocument(input: $input) {
      result {
        rowId
      }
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
  const common = {
    pParentId: parentId,
    pName: page.name,
    pOrderIndex: page.orderKey,
  }
  if (!page.documentId) {
    const { addTreeNode } = await run(AddPageFolder, {
      input: { ...common, pNodeType: 'folder' },
    })
    return addTreeNode!.result!.rowId
  }
  const { createPageWithDocument } = await run(CreatePage, {
    input: {
      ...common,
      pDocumentId: page.documentId,
      pSlug: page.slug,
      pData: blankDocument('page'),
      pType: 'page',
    },
  })
  return createPageWithDocument!.result!.rowId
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
    pName: entry.name,
    pSlug: entry.slug,
    pParentId: parentId,
    pOrderIndex: entry.orderKey,
  }
}

const SYMBOLS: LibraryWriter = {
  folder: async (run, input) =>
    (await run(AddSymbolFolder, { input })).addSymbolNode!.result!.rowId,
  entry: (run, entry, parentId) =>
    run(CreateSymbol, {
      input: {
        pSymbolId: entry.documentId,
        pData: blankDocument('symbol'),
        ...entryInput(entry, parentId),
      },
    }),
}

const TEMPLATES: LibraryWriter = {
  folder: async (run, input) =>
    (await run(AddTemplateFolder, { input })).addTemplateNode!.result!.rowId,
  entry: (run, entry, parentId) =>
    run(CreateTemplate, {
      input: {
        pDocumentId: entry.documentId,
        pData: blankDocument('page'),
        ...entryInput(entry, parentId),
      },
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

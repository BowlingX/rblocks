import type { ComponentProps } from 'react'

import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'

import type { OrphanedDocumentRow } from '#cms/restore'
import type {
  TreeLocationNode,
  TreeLocationSource,
} from '#editor/tree-location'
import type { TreeKind } from '#gql/graphql.js'
import type { TreeDataSource } from '#ui/tree'

import preview from '#.storybook/preview'

import type { RestoreOutcome } from './restore-conflict.types.js'

import {
  type RestoreConflict,
  type RestoreConflictKind,
  RestoreConflictDialog,
} from './restore-conflict-dialog.js'
import { isFolder } from './restore-deleted-format.js'

function node(
  id: string,
  name: string,
  parentId: string | null,
  nodeType: string,
): TreeLocationNode {
  return {
    id,
    parentId,
    hasChildren: nodeType === 'folder',
    slug: id,
    slugPath: id,
    name,
    nodeType,
  }
}

function treeOf(nodes: TreeLocationNode[]): TreeDataSource<TreeLocationNode> {
  return {
    getChildren: (parentId) =>
      nodes.filter((n) => (n.parentId ?? 'root') === parentId).map((n) => n.id),
    getParent: (id) => nodes.find((n) => n.id === id)?.parentId ?? null,
    getNode: (id) => nodes.find((n) => n.id === id) ?? null,
  }
}

function locationOf(foldersOnly: boolean): TreeLocationSource {
  return {
    dataSource: treeOf([
      node('section', 'Section', null, 'folder'),
      node('home', 'Home', 'section', 'document'),
      node('about', 'About', 'section', 'document'),
    ]),
    rootIcon: null,
    getNodeIcon: () => null,
    isNodeSelectable: foldersOnly ? isFolder : () => true,
  }
}

function orphan(overrides: Partial<OrphanedDocumentRow>): OrphanedDocumentRow {
  return {
    __typename: 'OrphanedDocument',
    documentId: crypto.randomUUID(),
    nodeId: crypto.randomUUID(),
    parentNodeId: null,
    baselineVariantId: crypto.randomUUID(),
    deletedAt: new Date('2026-06-01T10:00:00Z').toISOString(),
    lastKnownName: 'Winter Campaign',
    lastKnownSlugPath: 'pages/winter-campaign',
    tree: 'document',
    nodeType: 'document',
    wasPublished: true,
    sourceKind: 'delete',
    sourceOpId: crypto.randomUUID(),
    isLive: false,
    deletedByUser: null,
    ...overrides,
  }
}

function conflict(
  kind: RestoreConflictKind,
  overrides?: Partial<OrphanedDocumentRow>,
): RestoreConflict {
  return {
    row: orphan(overrides ?? {}),
    kind,
    message: 'A node with that slug already exists.',
  }
}

const resolved = async (): Promise<RestoreOutcome> => ({ status: 'resolved' })

const meta = preview.meta({
  title: 'Editor / Restore / RestoreConflictDialog',
  component: RestoreConflictDialog,
  parameters: { layout: 'centered' },
  args: {
    location: locationOf(false),
    onResolve: fn(resolved),
    onCancel: fn(),
  },
})

export const ParentMissing = meta.story({
  args: { conflict: conflict('parent') },
  play: async () => {
    await waitFor(() =>
      expect(screen.getByText('Location')).toBeInTheDocument(),
    )
    expect(screen.getByRole('button', { name: 'Restore' })).toBeInTheDocument()
  },
})

export const RestoreToTopLevel = meta.story({
  args: { conflict: conflict('parent') },
  play: async ({ args }) => {
    await userEvent.click(await screen.findByText('Location'))
    await userEvent.click(
      await screen.findByRole('treeitem', { name: /root/iu }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Restore' }))
    await waitFor(() =>
      expect(args.onResolve).toHaveBeenCalledWith({ restoreToRoot: true }),
    )
  },
})

async function typeAndRestore(placeholder: string, value: string) {
  await userEvent.type(await screen.findByPlaceholderText(placeholder), value)
  await userEvent.click(screen.getByRole('button', { name: 'Restore' }))
}

async function pickFolderOnly({
  onResolve,
}: Pick<ComponentProps<typeof RestoreConflictDialog>, 'onResolve'>) {
  await userEvent.click(await screen.findByText('Location'))
  const section = await screen.findByRole('treeitem', { name: /section/iu })
  await userEvent.click(within(section).getByRole('button', { name: 'Expand' }))
  await userEvent.click(await screen.findByRole('treeitem', { name: /home/iu }))
  expect(screen.getByRole('treeitem', { name: /home/iu })).toBeInTheDocument()
  await userEvent.click(section)
  await userEvent.click(screen.getByRole('button', { name: 'Restore' }))
  await waitFor(() =>
    expect(onResolve).toHaveBeenCalledWith({ targetParentId: 'section' }),
  )
}

const foldersOnly = (tree: TreeKind, nodeType: string = tree) => ({
  conflict: conflict('parent', { tree, nodeType, documentId: null }),
  location: locationOf(true),
})

/** Only folders are valid parents for symbols, so leaf rows ignore activation. */
export const SymbolParentMissing = meta.story({
  args: foldersOnly('symbol'),
  play: ({ args }) => pickFolderOnly(args),
})

export const TemplateParentMissing = meta.story({
  args: foldersOnly('template'),
  play: ({ args }) => pickFolderOnly(args),
})

export const AssetParentMissing = meta.story({
  args: foldersOnly('asset'),
  play: ({ args }) => pickFolderOnly(args),
})

export const FolderTargetsOnlyFolders = meta.story({
  args: foldersOnly('document', 'folder'),
  play: ({ args }) => pickFolderOnly(args),
})

export const LocationLoadFailed = meta.story({
  args: {
    conflict: conflict('parent'),
    location: null,
    locationError: new Error('Failed to fetch'),
  },
  play: async () => {
    expect(await screen.findByText('Couldn’t restore')).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Restore' }),
    ).not.toBeInTheDocument()
  },
})

export const SlugConflict = meta.story({
  args: { conflict: conflict('slug') },
  play: async ({ args }) => {
    await typeAndRestore('unique-slug', 'new-slug')
    await waitFor(() =>
      expect(args.onResolve).toHaveBeenCalledWith({ newSlug: 'new-slug' }),
    )
  },
})

export const FolderNameConflict = meta.story({
  args: {
    conflict: {
      row: orphan({ nodeType: 'folder', documentId: null }),
      kind: 'name',
      message: 'A folder with this name already exists at this level.',
    },
  },
  play: async ({ args }) => {
    await typeAndRestore('Unique folder name', 'Blog (restored)')
    await waitFor(() =>
      expect(args.onResolve).toHaveBeenCalledWith({
        newName: 'Blog (restored)',
      }),
    )
  },
})

export const SlugConflictRepeated = meta.story({
  args: {
    conflict: {
      row: orphan({}),
      kind: 'slug',
      message: 'The original slug is taken.',
    },
    onResolve: fn(async (): Promise<RestoreOutcome> => ({
      status: 'failed',
      message: 'That slug is also taken.',
    })),
  },
  play: async ({ args }) => {
    await waitFor(() =>
      expect(
        screen.getByText('The original slug is taken.'),
      ).toBeInTheDocument(),
    )
    await typeAndRestore('unique-slug', 'another-slug')

    await waitFor(() =>
      expect(args.onResolve).toHaveBeenCalledWith({ newSlug: 'another-slug' }),
    )
    expect(await screen.findByText(/also taken/iu)).toBeInTheDocument()
  },
})

export const SlugInvalidFormat = meta.story({
  args: { conflict: conflict('slug') },
  play: async ({ args }) => {
    await typeAndRestore('unique-slug', 'Bad Slug')

    expect(
      await screen.findByText(/may only contain lowercase letters/iu),
    ).toBeInTheDocument()
    expect(args.onResolve).not.toHaveBeenCalled()
  },
})

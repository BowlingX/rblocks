import { expect, fn, screen, userEvent, waitFor } from 'storybook/test'

import type { DocumentTreeNode } from '#cms/document-tree'
import type { OrphanedDocumentRow } from '#cms/restore'
import type { TreeDataSource } from '#ui/tree'

import preview from '#.storybook/preview'

import type { RestoreOutcome } from './restore-conflict.types.js'

import {
  type RestoreConflict,
  type RestoreConflictKind,
  RestoreConflictDialog,
} from './restore-conflict-dialog.js'

function node(
  id: string,
  name: string,
  parentId: string | null,
  nodeType: 'folder' | 'document',
): DocumentTreeNode {
  return {
    id,
    parentId,
    hasChildren: nodeType === 'folder',
    slug: id,
    slugPath: parentId ? `${parentId}/${id}` : id,
    orderIndex: 'a0',
    sortPath: id,
    name,
    type: null,
    documentId: nodeType === 'document' ? crypto.randomUUID() : null,
    nodeType,
  }
}

const NODES = [
  node('pages', 'Pages', null, 'folder'),
  node('home', 'Home', 'pages', 'document'),
  node('about', 'About', 'pages', 'document'),
]

const dataSource: TreeDataSource<DocumentTreeNode> = {
  getChildren: (parentId) =>
    NODES.filter((n) => (n.parentId ?? 'root') === parentId).map((n) => n.id),
  getParent: (id) => NODES.find((n) => n.id === id)?.parentId ?? null,
  getNode: (id) => NODES.find((n) => n.id === id) ?? null,
}

function orphan(overrides: Partial<OrphanedDocumentRow>): OrphanedDocumentRow {
  return {
    __typename: 'OrphanedDocument',
    documentId: crypto.randomUUID(),
    nodeId: crypto.randomUUID(),
    baselineVariantId: crypto.randomUUID(),
    deletedAt: new Date('2026-06-01T10:00:00Z').toISOString(),
    lastKnownName: 'Winter Campaign',
    lastKnownSlugPath: 'pages/winter-campaign',
    tree: 'document',
    wasPublished: true,
    sourceKind: 'delete',
    sourceOpId: crypto.randomUUID(),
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
    dataSource,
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
      await screen.findByRole('treeitem', { name: /top level/iu }),
    )
    await userEvent.click(screen.getByRole('button', { name: 'Restore' }))
    await waitFor(() =>
      expect(args.onResolve).toHaveBeenCalledWith({ restoreToRoot: true }),
    )
  },
})

export const SlugConflict = meta.story({
  args: { conflict: conflict('slug') },
  play: async ({ args }) => {
    const input = await screen.findByPlaceholderText('unique-slug')
    await userEvent.type(input, 'new-slug')
    await userEvent.click(screen.getByRole('button', { name: 'Restore' }))
    await waitFor(() =>
      expect(args.onResolve).toHaveBeenCalledWith({ newSlug: 'new-slug' }),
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
    const input = await screen.findByPlaceholderText('unique-slug')
    await userEvent.type(input, 'another-slug')
    await userEvent.click(screen.getByRole('button', { name: 'Restore' }))

    await waitFor(() =>
      expect(args.onResolve).toHaveBeenCalledWith({ newSlug: 'another-slug' }),
    )
    expect(await screen.findByText(/also taken/iu)).toBeInTheDocument()
  },
})

export const SymbolDeferred = meta.story({
  args: { conflict: conflict('parent', { tree: 'symbol' }) },
  play: async () => {
    await waitFor(() =>
      expect(screen.getByText(/isn’t supported yet/u)).toBeInTheDocument(),
    )
    expect(
      screen.queryByRole('button', { name: 'Restore' }),
    ).not.toBeInTheDocument()
  },
})

export const SlugInvalidFormat = meta.story({
  args: { conflict: conflict('slug') },
  play: async ({ args }) => {
    const input = await screen.findByPlaceholderText('unique-slug')
    await userEvent.type(input, 'Bad Slug')
    await userEvent.click(screen.getByRole('button', { name: 'Restore' }))

    expect(
      await screen.findByText(/may only contain lowercase letters/iu),
    ).toBeInTheDocument()
    expect(args.onResolve).not.toHaveBeenCalled()
  },
})

import { useCallback, useState } from 'react'

import { HttpResponse } from 'msw/http'
import {
  expect,
  fn,
  mocked,
  screen,
  userEvent,
  waitFor,
  within,
} from 'storybook/test'

import type { OrphanedDocumentRow } from '#cms/restore'

import preview from '#.storybook/preview'
import {
  mockEmptyAssetTrashMutationBlocks,
  mockOrphanedDocumentsQueryBlocks,
  mockPurgeDeletedAssetNodeMutationBlocks,
  type OrphanedDocumentsQuery,
} from '#cms/static/__mocks__/msw.js'
import { withGalleryProviders } from '#tiptap/__fixtures__/asset-gallery-story-fixtures.jsx'
import { Dialog, useConfirmAction } from '#ui/dialog'

import {
  type RestoreConflict,
  RestoreConflictDialog,
} from './restore-conflict-dialog.js'
import { RestoreDeletedDialogView } from './restore-deleted-dialog-view.js'
import { RestoreDeletedDialog } from './restore-deleted-dialog.js'
import { messages } from './restore-deleted-dialog.lang.js'
import { restoreConfirmCopy } from './restore-row-action.js'

const orphan = (
  overrides: Partial<OrphanedDocumentRow>,
): OrphanedDocumentRow => ({
  __typename: 'OrphanedDocument',
  documentId: crypto.randomUUID(),
  nodeId: crypto.randomUUID(),
  parentNodeId: null,
  baselineVariantId: crypto.randomUUID(),
  deletedAt: new Date('2026-06-01T10:00:00Z').toISOString(),
  lastKnownName: 'Old Page',
  lastKnownSlugPath: 'pages/old-page',
  tree: 'document',
  wasPublished: true,
  sourceKind: 'delete',
  sourceOpId: crypto.randomUUID(),
  nodeType: 'document',
  isLive: false,
  deletedByUser: null,
  ...overrides,
})

const meta = preview.meta({
  title: 'Editor / Restore / RestoreDeletedDialog',
  component: RestoreDeletedDialogView,
  parameters: { layout: 'centered' },
  args: {
    open: true,
    onOpenChange: fn(),
    tree: 'document' as const,
    rows: [],
    loading: false,
    loadingMore: false,
    hasNextPage: false,
    onLoadMore: fn(),
    totalCount: 0,
    onRestore: fn(),
  },
})

export const WithItems = meta.story({
  args: {
    rows: [
      orphan({ lastKnownName: 'Winter Campaign', tree: 'document' }),
      orphan({
        lastKnownName: 'Header',
        lastKnownSlugPath: 'navigation/header',
        tree: 'symbol',
        wasPublished: false,
      }),
    ],
  },
  play: async ({ args }) => {
    const actionButtons = await screen.findAllByRole('button', {
      name: 'Actions',
    })
    expect(actionButtons.length).toBeGreaterThanOrEqual(2)

    // Narrow the scroller so the grid overflows and the pinned actions column has to stay in view.
    const scroller = screen.getByRole('table').parentElement as HTMLElement
    scroller.style.width = '40rem'
    expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth)
    const visible = scroller.getBoundingClientRect()
    const button = actionButtons[0]!.getBoundingClientRect()
    expect(button.left).toBeGreaterThanOrEqual(visible.left)
    expect(button.right).toBeLessThanOrEqual(visible.right)

    await userEvent.click(actionButtons[0]!)
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Restore' }),
    )
    await waitFor(() => expect(args.onRestore).toHaveBeenCalled())
    const [restoredRow] = mocked(args.onRestore).mock.calls[0]!
    expect(restoredRow.lastKnownName).toBe('Winter Campaign')
  },
})

export const WithNestedItems = meta.story({
  args: {
    rows: [
      orphan({
        nodeId: 'folder',
        lastKnownName: 'Features',
        lastKnownSlugPath: 'features',
      }),
      orphan({
        nodeId: 'child-a',
        parentNodeId: 'folder',
        lastKnownName: 'Premium',
        lastKnownSlugPath: 'features/premium',
      }),
      orphan({
        nodeId: 'child-b',
        parentNodeId: 'folder',
        lastKnownName: 'Basic',
        lastKnownSlugPath: 'features/basic',
      }),
    ],
  },
  play: async () => {
    expect(await screen.findByText('Features')).toBeInTheDocument()
    expect(await screen.findByText('Premium')).toBeInTheDocument()
    expect(await screen.findByText('Basic')).toBeInTheDocument()

    const collapse = await screen.findByRole('button', {
      name: /collapse row/iu,
    })
    await userEvent.click(collapse)
    await waitFor(() =>
      expect(screen.queryByText('Premium')).not.toBeInTheDocument(),
    )
  },
})

export const WithDeletedFolder = meta.story({
  args: {
    rows: [
      orphan({
        nodeId: 'folder',
        documentId: null,
        nodeType: 'folder',
        lastKnownName: 'Campaigns',
        lastKnownSlugPath: null,
        wasPublished: false,
      }),
      orphan({
        nodeId: 'child',
        parentNodeId: 'folder',
        lastKnownName: 'Spring',
        lastKnownSlugPath: 'spring',
      }),
      orphan({
        nodeId: 'asset',
        documentId: null,
        tree: 'asset',
        nodeType: 'asset',
        lastKnownName: 'hero.png',
        lastKnownSlugPath: 'images/hero.png',
        wasPublished: false,
      }),
    ],
  },
  play: async ({ args }) => {
    const folderRow = (await screen.findByText('Campaigns')).closest('tr')!
    expect(within(folderRow).getByText('Folder')).toBeInTheDocument()
    const assetRow = (await screen.findByText('hero.png')).closest('tr')!
    expect(within(assetRow).getByText('Asset')).toBeInTheDocument()

    await userEvent.click(
      within(folderRow).getByRole('button', { name: 'Actions' }),
    )
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Restore' }),
    )
    await waitFor(() => expect(args.onRestore).toHaveBeenCalled())
    expect(mocked(args.onRestore).mock.calls[0]![0].nodeId).toBe('folder')
  },
})

export const Empty = meta.story({
  args: { rows: [] },
  play: async () => {
    await waitFor(() =>
      expect(screen.getByText('The trash is empty.')).toBeInTheDocument(),
    )
  },
})

export const WithNestedConflict = meta.story({
  args: {
    rows: [orphan({ lastKnownName: 'Winter Campaign' })],
    children: (
      <RestoreConflictDialog
        conflict={{
          row: orphan({ lastKnownName: 'Winter Campaign' }),
          kind: 'slug',
          message: 'The original slug is taken.',
        }}
        location={null}
        onResolve={async () => ({ status: 'resolved' })}
        onCancel={fn()}
      />
    ),
  },
  play: async () => {
    expect(await screen.findByText('Winter Campaign')).toBeInTheDocument()
    expect(
      await screen.findByPlaceholderText('unique-slug'),
    ).toBeInTheDocument()
  },
})

const CONFIRM_COPY = restoreConfirmCopy(
  messages.confirmRestoreTitle,
  messages.confirmRestoreDescription,
)

function ConfirmThenConflictHost() {
  const [conflict, setConflict] = useState<RestoreConflict | null>(null)
  const restore = useCallback(
    async (row: OrphanedDocumentRow) => () =>
      setConflict({
        row,
        kind: 'slug',
        message: 'The original slug is taken.',
      }),
    [],
  )
  const confirm = useConfirmAction(CONFIRM_COPY, restore, (row) => ({
    name: row.lastKnownName,
  }))
  const cancelConflict = useCallback(() => setConflict(null), [])
  return (
    <RestoreDeletedDialogView
      open
      onOpenChange={fn()}
      tree="document"
      rows={[orphan({ lastKnownName: 'Winter Campaign' })]}
      totalCount={1}
      loading={false}
      loadingMore={false}
      hasNextPage={false}
      onLoadMore={fn()}
      onRestore={confirm.request}
    >
      <Dialog.Confirm {...confirm.dialog} />
      <RestoreConflictDialog
        conflict={conflict}
        location={null}
        onResolve={async () => ({ status: 'resolved' })}
        onCancel={cancelConflict}
      />
    </RestoreDeletedDialogView>
  )
}

/** The confirm's follow-up opens the conflict dialog only after the confirm closed, so it stays nested in the grid dialog. */
export const ConfirmThenConflict = meta.story({
  render: () => <ConfirmThenConflictHost />,
  play: async () => {
    const [actions] = await screen.findAllByRole('button', { name: 'Actions' })
    await userEvent.click(actions!)
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Restore' }),
    )
    const confirm = await screen.findByRole('alertdialog', {
      name: 'Restore Winter Campaign?',
    })
    await userEvent.click(
      within(confirm).getByRole('button', { name: 'Restore' }),
    )
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
    const slugField = await screen.findByPlaceholderText('unique-slug')
    const gridDialog = screen.getByRole('dialog', {
      name: 'Trash',
      hidden: true,
    })
    await waitFor(() =>
      expect(gridDialog).toHaveAttribute('data-nested-dialog-open'),
    )

    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(slugField).not.toBeInTheDocument())
    expect(gridDialog).toBeInTheDocument()
    await waitFor(() =>
      expect(gridDialog).not.toHaveAttribute('data-nested-dialog-open'),
    )
  },
})

const deletedAsset = (name: string) =>
  orphan({
    nodeId: name,
    documentId: null,
    parentNodeId: null,
    deletedByUser: null,
    tree: 'asset',
    nodeType: 'asset',
    lastKnownName: name,
    lastKnownSlugPath: `images/${name}`,
    wasPublished: false,
  })

async function openRowActions(name: string) {
  const row = (await screen.findByText(name)).closest('tr')!
  await userEvent.click(within(row).getByRole('button', { name: 'Actions' }))
  return row
}

async function expectRestoreOnly() {
  await screen.findByRole('menuitem', { name: 'Restore' })
  expect(
    screen.queryByRole('menuitem', { name: 'Delete permanently' }),
  ).toBeNull()
}

/** A row that is still live says why on its icon and offers Restore only; the footer empties the whole trash. */
export const PurgeActions = meta.story({
  args: {
    rows: [
      orphan({ lastKnownName: 'Old Page' }),
      orphan({
        nodeId: 'live-folder',
        lastKnownName: 'Live Folder',
        lastKnownSlugPath: null,
        nodeType: 'folder',
        isLive: true,
      }),
      orphan({
        parentNodeId: 'live-folder',
        lastKnownName: 'Live Page',
        isLive: true,
      }),
    ],
    totalCount: 3,
    onPurge: fn(),
    onEmptyTrash: fn(),
  },
  play: async ({ args }) => {
    const liveRow = (await screen.findByText('Live Page')).closest('tr')!
    await userEvent.hover(
      within(liveRow).getByRole('button', { name: 'Live until published' }),
    )
    await screen.findByText('Permanently removable when deletion is published')
    await openRowActions('Live Page')
    await expectRestoreOnly()
    await userEvent.keyboard('{Escape}')
    await openRowActions('Live Folder')
    await expectRestoreOnly()
    await userEvent.keyboard('{Escape}')

    await openRowActions('Old Page')
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Delete permanently' }),
    )
    await waitFor(() =>
      expect(args.onPurge).toHaveBeenCalledWith(
        expect.objectContaining({ lastKnownName: 'Old Page' }),
      ),
    )
  },
})

/** Symbols and templates never publish as pages, so their trash has no Published column. */
export const SymbolTrash = meta.story({
  args: {
    tree: 'symbol' as const,
    rows: [
      orphan({
        lastKnownName: 'Header',
        lastKnownSlugPath: 'navigation/header',
        tree: 'symbol',
        wasPublished: false,
      }),
    ],
    totalCount: 1,
  },
  play: async () => {
    await screen.findByText('Header')
    expect(screen.queryByRole('columnheader', { name: 'Published' })).toBeNull()
  },
})

let trashed: OrphanedDocumentRow[] = []

const trashHandlers = [
  mockOrphanedDocumentsQueryBlocks(() =>
    HttpResponse.json({
      data: {
        orphanedDocuments: {
          nodes: trashed,
          pageInfo: { hasNextPage: false, endCursor: null },
          totalCount: trashed.length,
        },
      } as OrphanedDocumentsQuery,
    }),
  ),
  mockPurgeDeletedAssetNodeMutationBlocks(({ variables }) => {
    trashed = trashed.filter((row) => row.nodeId !== variables.nodeId)
    return HttpResponse.json({
      data: {
        purgeDeletedAssetNode: {
          __typename: 'PurgeDeletedAssetNodePayload',
          result: 1,
        },
      },
    })
  }),
  mockEmptyAssetTrashMutationBlocks(() => {
    trashed = []
    return HttpResponse.json({
      data: {
        emptyAssetTrash: { __typename: 'EmptyAssetTrashPayload', result: 1 },
      },
    })
  }),
]

async function confirmPurge(title: string) {
  const confirm = await screen.findByRole('alertdialog', { name: title })
  await userEvent.click(
    within(confirm).getByRole('button', { name: 'Delete permanently' }),
  )
}

const trashOf = (rows: () => OrphanedDocumentRow[]) => ({
  decorators: [withGalleryProviders],
  beforeEach({
    msw,
  }: {
    msw: { use: (...handlers: typeof trashHandlers) => void }
  }) {
    trashed = rows()
    msw.use(...trashHandlers)
  },
})

const assetTrash = (...names: string[]) =>
  trashOf(() => names.map((name) => deletedAsset(name)))

/** A confirmed permanent delete takes the entry out of the trash; emptying the trash clears the rest. */
export const PurgesFromTrash = meta.story({
  ...assetTrash('hero.png', 'logo.svg'),
  render: () => (
    <RestoreDeletedDialog open onOpenChange={fn()} tree="asset" canPurge />
  ),
  play: async () => {
    await openRowActions('hero.png')
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Delete permanently' }),
    )
    await confirmPurge('Delete hero.png permanently?')
    await waitFor(() => expect(screen.queryByText('hero.png')).toBeNull())
    expect(screen.getByText('logo.svg')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Empty trash' }))
    await confirmPurge('Empty the trash?')
    await waitFor(() =>
      expect(screen.getByText('The trash is empty.')).toBeInTheDocument(),
    )
    expect(screen.queryByRole('button', { name: 'Empty trash' })).toBeNull()
  },
})

/** Pages nest, so deleting one permanently warns about the deleted pages below it. */
export const PagePurgeConfirm = meta.story({
  ...trashOf(() => [orphan({ lastKnownName: 'Products' })]),
  render: () => (
    <RestoreDeletedDialog open onOpenChange={fn()} tree="document" canPurge />
  ),
  play: async () => {
    await openRowActions('Products')
    await userEvent.click(
      await screen.findByRole('menuitem', { name: 'Delete permanently' }),
    )
    const confirm = await screen.findByRole('alertdialog', {
      name: 'Delete Products permanently?',
    })
    expect(confirm).toHaveTextContent('includes the deleted items inside it')
  },
})

/** Without write access the trash lists and restores, and deletes nothing permanently. */
export const ReadOnlyTrash = meta.story({
  ...assetTrash('hero.png'),
  render: () => (
    <RestoreDeletedDialog
      open
      onOpenChange={fn()}
      tree="asset"
      canPurge={false}
    />
  ),
  play: async () => {
    await openRowActions('hero.png')
    await expectRestoreOnly()
    expect(screen.queryByRole('button', { name: 'Empty trash' })).toBeNull()
  },
})

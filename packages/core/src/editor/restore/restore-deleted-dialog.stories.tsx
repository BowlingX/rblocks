import { expect, fn, screen, userEvent, waitFor } from 'storybook/test'

import type { OrphanedDocumentRow } from '#cms/restore'

import preview from '#.storybook/preview'

import { RestoreConflictDialog } from './restore-conflict-dialog.js'
import { RestoreDeletedDialogView } from './restore-deleted-dialog-view.js'

const orphan = (
  overrides: Partial<OrphanedDocumentRow>,
): OrphanedDocumentRow => ({
  __typename: 'OrphanedDocument',
  documentId: crypto.randomUUID(),
  nodeId: crypto.randomUUID(),
  baselineVariantId: crypto.randomUUID(),
  deletedAt: new Date('2026-06-01T10:00:00Z').toISOString(),
  lastKnownName: 'Old Page',
  lastKnownSlugPath: 'pages/old-page',
  tree: 'document',
  wasPublished: true,
  sourceKind: 'delete',
  sourceOpId: crypto.randomUUID(),
  ...overrides,
})

const meta = preview.meta({
  title: 'Editor / Restore / RestoreDeletedDialog',
  component: RestoreDeletedDialogView,
  parameters: { layout: 'centered' },
  args: {
    open: true,
    onOpenChange: fn(),
    rows: [],
    loading: false,
    loadingMore: false,
    hasNextPage: false,
    onLoadMore: fn(),
    restoringId: null,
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
    const restoreButtons = await screen.findAllByRole('button', {
      name: 'Restore',
    })
    expect(restoreButtons.length).toBeGreaterThanOrEqual(2)

    const scroller = screen.getByRole('table').parentElement as HTMLElement
    expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth)
    const visible = scroller.getBoundingClientRect()
    const button = restoreButtons[0]!.getBoundingClientRect()
    expect(button.left).toBeGreaterThanOrEqual(visible.left)
    expect(button.right).toBeLessThanOrEqual(visible.right)

    await userEvent.click(restoreButtons[0]!)
    await waitFor(() => expect(args.onRestore).toHaveBeenCalled())
    const [restoredRow] = args.onRestore.mock.calls[0]!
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

export const Empty = meta.story({
  args: { rows: [] },
  play: async () => {
    await waitFor(() =>
      expect(
        screen.getByText('No deleted items to restore.'),
      ).toBeInTheDocument(),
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
        dataSource={null}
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

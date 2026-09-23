import { expect, fn, screen, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { groupHistoryByVariant } from '#cms/restore'
import {
  historyEntry as entry,
  historyVariant as variant,
} from '#cms/restore/__tests__/history-fixtures.js'

import { HistoryDialogView } from './history-dialog-view.js'

const meta = preview.meta({
  title: 'Editor / History / HistoryDialog',
  component: HistoryDialogView,
  parameters: { layout: 'centered' },
  args: {
    open: true,
    onOpenChange: fn(),
    groups: [],
    loading: false,
    loadingMore: false,
    hasNextPage: false,
    onLoadMore: fn(),
    totalCount: 0,
    loadedCount: 0,
    onRestore: fn(),
    onCompare: fn(),
  },
})

export const WithVersions = meta.story({
  args: {
    totalCount: 3,
    loadedCount: 3,
    groups: groupHistoryByVariant(
      [
        entry({
          action: 'publish',
          variantId: 'default',
          createdAt: new Date('2026-06-12T12:00:00Z').toISOString(),
        }),
        entry({
          action: 'unpublish',
          variantId: 'default',
          publishId: null,
          publishedBy: 'system-user-id',
          publishedByUser: null,
          createdByUser: null,
          createdAt: new Date('2026-06-11T08:00:00Z').toISOString(),
        }),
        entry({
          action: 'publish',
          variantId: 'campaign',
          createdAt: new Date('2026-06-09T08:00:00Z').toISOString(),
        }),
      ],
      [
        variant('default', 'Default', 'a0'),
        variant('campaign', 'Campaign', 'a1'),
      ],
      'Deleted variant',
    ),
  },
  play: async ({ args, canvasElement }) => {
    const grid = within(
      await screen.findByRole('table', { name: 'Publish history' }),
    )
    expect(grid.getByText('Default')).toBeInTheDocument()
    expect(grid.getByText('Campaign')).toBeInTheDocument()
    expect(grid.getAllByText('Jane Doe')).not.toHaveLength(0)
    expect(grid.getAllByText('Sam Editor')).toHaveLength(2)
    expect(grid.getByText('system-user-id')).toBeInTheDocument()
    expect(grid.getAllByText('Current').length).toBeGreaterThanOrEqual(1)

    const publishedRows = grid
      .getAllByText('Published')
      .map((cell) => cell.closest('tr')!)
    const actionButtons = grid.getAllByRole('button', { name: 'Actions' })
    expect(actionButtons).toHaveLength(publishedRows.length)
    expect(
      within(grid.getByText('Unpublished').closest('tr')!).queryByRole(
        'button',
        { name: 'Actions' },
      ),
    ).toBeNull()

    await userEvent.click(actionButtons[0]!)
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(
      await body.findByRole('menuitem', { name: 'Compare' }),
    )
    await waitFor(() => expect(args.onCompare).toHaveBeenCalled())
    await userEvent.click(actionButtons[0]!)
    await userEvent.click(
      await body.findByRole('menuitem', { name: 'Restore' }),
    )
    await waitFor(() => expect(args.onRestore).toHaveBeenCalled())
    const [restored] = args.onRestore.mock.calls[0]!
    expect(restored.action).toBe('publish')
  },
})

export const Empty = meta.story({
  args: { groups: [] },
  play: async () => {
    await waitFor(() =>
      expect(
        screen.getByText('No published versions yet.'),
      ).toBeInTheDocument(),
    )
  },
})

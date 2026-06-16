import { type ReactNode, useCallback, useState } from 'react'

import { expect, fireEvent, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'

import type { RowSelectionState, SortingState } from './index.js'

import { DataGrid, createDataGridColumns } from './data-grid.js'

interface DemoRow {
  id: string
  name: string
  email: string
  role: string
  createdAt: string
}

const ROLES = ['Admin', 'Editor', 'Viewer']

function makeRows(count: number, offset = 0): Array<DemoRow> {
  return Array.from({ length: count }, (_, index) => {
    const n = offset + index
    return {
      id: `row-${n}`,
      name: `Person ${String(n).padStart(3, '0')}`,
      email: `person${n}@example.com`,
      role: ROLES[n % ROLES.length] as string,
      createdAt: `2024-${String((n % 12) + 1).padStart(2, '0')}-15`,
    }
  })
}

const columns = createDataGridColumns<DemoRow>([
  { accessorKey: 'name', header: 'Name', size: 180 },
  { accessorKey: 'email', header: 'Email', size: 240 },
  {
    accessorKey: 'role',
    header: 'Role',
    size: 120,
    cell: ({ getValue }) => (
      <span
        style={{
          padding: '0.0625rem 0.375rem',
          borderRadius: 'var(--blocks-radius-xs)',
          backgroundColor: 'var(--blocks-muted)',
          color: 'var(--blocks-muted-foreground)',
          fontSize: 'var(--blocks-font-size-xs)',
        }}
      >
        {getValue<string>()}
      </span>
    ),
  },
  { accessorKey: 'createdAt', header: 'Created', size: 140 },
])

const getRowId = (row: DemoRow) => row.id

function GridFrame({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        width: 640,
        height: 360,
        border: '1px solid var(--blocks-border)',
        borderRadius: 'var(--blocks-radius-sm)',
        overflow: 'hidden',
      }}
    >
      {children}
    </div>
  )
}

/**
 * A generic, virtualized data grid built on TanStack Table. Supports row
 * selection, column sorting, column resizing, and consumer-driven infinite
 * scrolling. Columns are TanStack `ColumnDef`s with custom `cell` renderers.
 */
const meta = preview.meta({
  title: 'UI/DataGrid',
  component: DataGrid,
  parameters: {
    layout: 'centered',
  },
})

/**
 * Basic grid: virtualized rows, sortable + resizable columns, a custom Role cell.
 */
export const Default = meta.story({
  render: () => (
    <GridFrame>
      <DataGrid<DemoRow>
        aria-label="People"
        columns={columns}
        data={makeRows(200)}
        getRowId={getRowId}
      />
    </GridFrame>
  ),
})

/**
 * Toggleable row selection. A checkbox column with a select-all header is
 * auto-prepended; the header goes indeterminate on a partial selection.
 */
export const RowSelection = meta.story({
  render: function Render() {
    const [selection, setSelection] = useState<RowSelectionState>({})
    const count = Object.keys(selection).length
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <span style={{ fontSize: 'var(--blocks-font-size-sm)' }}>
          Selected: {count}
        </span>
        <GridFrame>
          <DataGrid<DemoRow>
            aria-label="People"
            columns={columns}
            data={makeRows(50)}
            getRowId={getRowId}
            enableRowSelection
            rowSelection={selection}
            onRowSelectionChange={setSelection}
          />
        </GridFrame>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const selectAll = await canvas.findByRole('checkbox', {
      name: /select all rows/iu,
    })

    await userEvent.click(selectAll)
    expect(selectAll).toBeChecked()

    const rowCheckboxes = canvas.getAllByRole('checkbox', {
      name: /select row/iu,
    })
    expect(rowCheckboxes[0]).toBeChecked()

    await userEvent.click(rowCheckboxes[0] as HTMLElement)
    expect(selectAll).toBePartiallyChecked()

    const center = (el: HTMLElement) => {
      const rect = el.getBoundingClientRect()
      return rect.left + rect.width / 2
    }
    const rowCheckbox = rowCheckboxes[0] as HTMLElement
    expect(Math.abs(center(selectAll) - center(rowCheckbox))).toBeLessThan(1.5)
  },
})

/**
 * Sortable headers. Clicking a header cycles ascending → descending and sets
 * `aria-sort`. Defaults to client-side sorting.
 */
export const Sorting = meta.story({
  render: function Render() {
    const [sorting, setSorting] = useState<SortingState>([])
    return (
      <GridFrame>
        <DataGrid<DemoRow>
          aria-label="People"
          columns={columns}
          data={makeRows(50)}
          getRowId={getRowId}
          sorting={sorting}
          onSortingChange={setSorting}
        />
      </GridFrame>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const nameButton = await canvas.findByRole('button', { name: /name/iu })
    const columnHeader = nameButton.closest('th')

    await userEvent.click(nameButton)
    expect(columnHeader).toHaveAttribute('aria-sort', 'ascending')

    await userEvent.click(nameButton)
    expect(columnHeader).toHaveAttribute('aria-sort', 'descending')
  },
})

/**
 * Consumer-driven infinite scroll. The grid calls `onLoadMore` near the end;
 * the consumer appends a page and toggles `isLoadingMore` / `hasNextPage`.
 */
export const InfiniteScroll = meta.story({
  render: function Render() {
    const [rows, setRows] = useState(() => makeRows(30))
    const [loading, setLoading] = useState(false)
    const hasNextPage = rows.length < 120

    const loadMore = useCallback(() => {
      setLoading(true)
      setTimeout(() => {
        setRows((prev) => [...prev, ...makeRows(30, prev.length)])
        setLoading(false)
      }, 700)
    }, [])

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <span style={{ fontSize: 'var(--blocks-font-size-sm)' }}>
          Loaded {rows.length}
          {loading ? ' · fetching…' : ''}
        </span>
        <GridFrame>
          <DataGrid<DemoRow>
            aria-label="People"
            columns={columns}
            data={rows}
            getRowId={getRowId}
            onLoadMore={loadMore}
            hasNextPage={hasNextPage}
            isLoadingMore={loading}
          />
        </GridFrame>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const table = canvas.getByRole('table')
    const scroller = table.parentElement as HTMLElement
    expect(table).toHaveAttribute('aria-rowcount', '30')

    scroller.scrollTop = scroller.scrollHeight
    fireEvent.scroll(scroller)

    await waitFor(() => expect(table).toHaveAttribute('aria-busy', 'true'))

    await waitFor(
      () =>
        expect(Number(table.getAttribute('aria-rowcount'))).toBeGreaterThan(30),
      { timeout: 4000 },
    )
  },
})

/**
 * Column resizing by dragging the right edge of a header cell.
 */
export const Resizing = meta.story({
  render: () => (
    <GridFrame>
      <DataGrid<DemoRow>
        aria-label="People"
        columns={columns}
        data={makeRows(50)}
        getRowId={getRowId}
      />
    </GridFrame>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const nameButton = await canvas.findByRole('button', { name: /name/iu })
    const headerCell = nameButton.closest('th') as HTMLElement
    const handle = within(headerCell).getByRole('button', {
      name: /resize column/iu,
    })

    const startWidth = headerCell.getBoundingClientRect().width
    const startX = handle.getBoundingClientRect().left

    fireEvent.mouseDown(handle, { clientX: startX })
    fireEvent.mouseMove(document, { clientX: startX + 80 })
    fireEvent.mouseUp(document, { clientX: startX + 80 })

    await waitFor(() =>
      expect(headerCell.getBoundingClientRect().width).toBeGreaterThan(
        startWidth + 20,
      ),
    )
  },
})

/**
 * Empty state shown when there is no data and nothing is loading.
 */
export const Empty = meta.story({
  render: () => (
    <GridFrame>
      <DataGrid<DemoRow>
        aria-label="People"
        columns={columns}
        data={[]}
        getRowId={getRowId}
        emptyState="No people yet."
      />
    </GridFrame>
  ),
})

/**
 * Initial loading state shows skeleton rows while the first page is fetched.
 */
export const Loading = meta.story({
  render: () => (
    <GridFrame>
      <DataGrid<DemoRow>
        aria-label="People"
        columns={columns}
        data={[]}
        getRowId={getRowId}
        isLoading
      />
    </GridFrame>
  ),
})

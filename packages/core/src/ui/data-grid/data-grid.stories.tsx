import { type ReactNode, useCallback, useEffect, useState } from 'react'

import {
  expect,
  fireEvent,
  fn,
  userEvent,
  waitFor,
  within,
} from 'storybook/test'

import preview from '#.storybook/preview'
import { CopyTextButton } from '#ui/copy-button'

import type {
  ColumnSizingState,
  RowReorder,
  RowSelectionState,
  SortingState,
} from './index.js'

import { createActionsColumn } from './actions-column.js'
import { createDataGridColumns } from './data-grid-columns.js'
import {
  keyboardDragRow,
  startKeyboardDrag,
} from './data-grid.story-fixtures.js'
import { ExpandToggle } from './expand-toggle.js'
import * as DataGrid from './namespace.js'

interface DemoRow {
  id: string
  name: string
  email: string
  role: string
  createdAt: string
}

const ROLES = ['Admin', 'Editor', 'Viewer']

function makeRows(count: number, offset = 0) {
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

interface TokenRow {
  id: string
  token: string
  action: string
}

const LONG_TOKEN = 'vQkjBC0KMVogw1NzCpEu6yT3rLxWqAdF9hPmZ'

function makeTokenRows(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    id: `token-${index}`,
    token: `${LONG_TOKEN}${index}`,
    action: index % 2 === 0 ? 'Published' : 'Unpublished',
  }))
}

const tokenColumns = createDataGridColumns<TokenRow>([
  {
    id: 'token',
    header: 'Published by',
    size: 160,
    enableSorting: false,
    cell: ({ row }) => <span>{row.original.token}</span>,
  },
  {
    id: 'action',
    header: 'Action',
    size: 120,
    enableSorting: false,
    cell: ({ row }) => <span>{row.original.action}</span>,
  },
])

const getTokenRowId = (row: TokenRow) => row.id

interface OrgRow {
  id: string
  name: string
  team: string
  headcount: number
  subRows?: Array<OrgRow>
}

const orgData: Array<OrgRow> = [
  {
    id: 'eng',
    name: 'Engineering',
    team: 'Org',
    headcount: 42,
    subRows: [
      {
        id: 'eng-fe',
        name: 'Frontend',
        team: 'Engineering',
        headcount: 12,
        subRows: [
          { id: 'eng-fe-web', name: 'Web', team: 'Frontend', headcount: 7 },
          { id: 'eng-fe-app', name: 'Mobile', team: 'Frontend', headcount: 5 },
        ],
      },
      { id: 'eng-be', name: 'Backend', team: 'Engineering', headcount: 18 },
    ],
  },
  {
    id: 'design',
    name: 'Design',
    team: 'Org',
    headcount: 9,
    subRows: [
      { id: 'design-product', name: 'Product', team: 'Design', headcount: 5 },
      { id: 'design-brand', name: 'Brand', team: 'Design', headcount: 4 },
    ],
  },
]

const orgColumns = createDataGridColumns<OrgRow>([
  {
    accessorKey: 'name',
    header: 'Name',
    size: 260,
    cell: ({ row }) => (
      <>
        <ExpandToggle row={row} />
        <span>{row.original.name}</span>
      </>
    ),
  },
  { accessorKey: 'team', header: 'Team', size: 140 },
  { accessorKey: 'headcount', header: 'Headcount', size: 120 },
])

const getOrgRowId = (row: OrgRow) => row.id
const getOrgSubRows = (row: OrgRow) => row.subRows

const people = (count: number) => (count === 1 ? '1 person' : `${count} people`)

function GridFrame({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        width: 640,
        height: 360,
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
  component: DataGrid.Root,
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
      <DataGrid.Root<DemoRow>
        aria-label="People"
        columns={columns}
        data={makeRows(200)}
        getRowId={getRowId}
      />
    </GridFrame>
  ),
})

const actionColumns = [
  ...columns,
  createActionsColumn<DemoRow>(() => [
    { id: 'edit', label: 'Edit', onSelect: () => {} },
  ]),
]

/** A thousand rows, each with an actions menu; all rows share one tooltip. */
export const LargeWithRowActions = meta.story({
  render: () => (
    <GridFrame>
      <DataGrid.Root<DemoRow>
        aria-label="People"
        columns={actionColumns}
        data={makeRows(1000)}
        getRowId={getRowId}
      />
    </GridFrame>
  ),
})

/** `count` adds a footer that counts the rows. */
export const WithCount = meta.story({
  render: () => (
    <GridFrame>
      <DataGrid.Root<DemoRow>
        aria-label="People"
        columns={columns}
        data={makeRows(200)}
        getRowId={getRowId}
        count={{ label: people }}
      />
    </GridFrame>
  ),
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('200 people')
  },
})

/** `footerActions` sit at the end of the footer, e.g. to copy what the grid lists. */
export const FooterActions = meta.story({
  render: () => (
    <GridFrame>
      <DataGrid.Root<DemoRow>
        aria-label="People"
        columns={columns}
        data={makeRows(12)}
        getRowId={getRowId}
        count={{ label: people }}
        footerActions={
          <CopyTextButton
            size="sm"
            variant="ghost"
            value={makeRows(12)
              .map((row) => row.email)
              .join('\n')}
          >
            Copy emails
          </CopyTextButton>
        }
      />
    </GridFrame>
  ),
})

/** `onRefresh` adds a footer refresh button that `isRefreshing` spins. */
export const Refresh = meta.story({
  render: function Render() {
    const [refreshing, setRefreshing] = useState(false)
    return (
      <GridFrame>
        <DataGrid.Root<DemoRow>
          aria-label="People"
          columns={columns}
          data={makeRows(12)}
          getRowId={getRowId}
          count={{ label: people }}
          isRefreshing={refreshing}
          onRefresh={() => setRefreshing(true)}
        />
      </GridFrame>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const refresh = canvas.getByRole('button', { name: 'Refresh' })
    await userEvent.click(refresh)
    await waitFor(() => expect(refresh).toBeDisabled())
    await expect(canvas.getAllByRole('row')).toHaveLength(13)
  },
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
          <DataGrid.Root<DemoRow>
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

/** Select-all reflects the rows present, so it clears once the selected rows are deleted. */
export const SelectionAfterDelete = meta.story({
  render: function Render() {
    const [rows, setRows] = useState(() => makeRows(5))
    const [selection, setSelection] = useState<RowSelectionState>({})
    const deleteSelected = () =>
      setRows((current) => current.filter((row) => !selection[getRowId(row)]))
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <button type="button" onClick={deleteSelected}>
          Delete selected
        </button>
        <GridFrame>
          <DataGrid.Root<DemoRow>
            aria-label="People"
            columns={columns}
            data={rows}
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
    await userEvent.click(
      canvas.getByRole('button', { name: /delete selected/iu }),
    )

    await waitFor(() => expect(selectAll).not.toBePartiallyChecked())
    expect(selectAll).not.toBeChecked()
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
        <DataGrid.Root<DemoRow>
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

    // The whole header cell sorts, not just its label.
    const cell = columnHeader!.getBoundingClientRect()
    const button = nameButton.getBoundingClientRect()
    expect(button.width).toBeGreaterThanOrEqual(cell.width - 2)
  },
})

type CheckState = boolean | 'mixed'

function expectCheckState(box: HTMLElement | undefined, state: CheckState) {
  if (state === 'mixed') {
    expect(box).toBePartiallyChecked()
    return
  }
  expect(box).not.toBePartiallyChecked()
  if (state) expect(box).toBeChecked()
  else expect(box).not.toBeChecked()
}

function hierarchyDriver(canvas: ReturnType<typeof within>) {
  const checkboxes = () =>
    canvas.getAllByRole('checkbox', { name: /select row/iu })
  return {
    toggle: (index: number) => userEvent.click(checkboxes()[index]!),
    expectChecks: (states: Record<number, CheckState>) =>
      waitFor(() => {
        for (const [index, state] of Object.entries(states)) {
          expectCheckState(checkboxes()[Number(index)], state)
        }
      }),
    expandTo: async (label: string, rowCount: number) => {
      const row = canvas.getByText(label).closest('tr')!
      await userEvent.click(
        within(row).getByRole('button', { name: /expand row/iu }),
      )
      await waitFor(() =>
        expect(
          Number(canvas.getByRole('table').getAttribute('aria-rowcount')),
        ).toBe(rowCount),
      )
    },
  }
}

/**
 * Hierarchical (tree) data via TanStack's native expansion. Pass `getSubRows`
 * and drop `<ExpandToggle row={row} />` at the start of a cell: it indents by
 * depth and toggles children. With selection enabled, selecting a parent
 * cascades to its descendants and a partial selection renders the parent
 * indeterminate.
 */
export const Hierarchical = meta.story({
  render: function Render() {
    const [selection, setSelection] = useState<RowSelectionState>({})
    return (
      <GridFrame>
        <DataGrid.Root<OrgRow>
          aria-label="Org"
          columns={orgColumns}
          data={orgData}
          getRowId={getOrgRowId}
          getSubRows={getOrgSubRows}
          enableRowSelection
          rowSelection={selection}
          onRowSelectionChange={setSelection}
        />
      </GridFrame>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const { toggle, expectChecks, expandTo } = hierarchyDriver(canvas)

    expect(canvas.getByRole('table')).toHaveAttribute('aria-rowcount', '2')

    await expandTo('Engineering', 4)
    await expandTo('Frontend', 6)
    expect(canvas.getByText('Web')).toBeInTheDocument()

    await toggle(2)
    await expectChecks({ 1: 'mixed' })

    await toggle(3)
    await expectChecks({ 1: true, 0: 'mixed' })

    await toggle(1)
    await expectChecks({ 1: false, 2: false, 3: false, 0: false })

    await toggle(0)
    await expectChecks({ 0: true, 4: true })

    await toggle(0)
    await expectChecks({ 2: false, 4: false })

    await toggle(5)
    await expectChecks({ 5: true })

    await expandTo('Design', 8)

    await toggle(6)
    await expectChecks({ 5: 'mixed' })

    await toggle(7)
    await expectChecks({ 5: false })
  },
})

/** With `enableSubRowSelection={false}` every row is selected on its own. */
export const HierarchicalIndependentSelection = meta.story({
  render: function Render() {
    const [selection, setSelection] = useState<RowSelectionState>({})
    return (
      <GridFrame>
        <DataGrid.Root<OrgRow>
          aria-label="Org"
          columns={orgColumns}
          data={orgData}
          getRowId={getOrgRowId}
          getSubRows={getOrgSubRows}
          enableRowSelection
          enableSubRowSelection={false}
          rowSelection={selection}
          onRowSelectionChange={setSelection}
        />
      </GridFrame>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const { toggle, expectChecks, expandTo } = hierarchyDriver(canvas)
    await expandTo('Engineering', 4)
    await expandTo('Frontend', 6)

    await toggle(2)
    await toggle(3)
    await expectChecks({ 3: true, 1: false })

    await toggle(1)
    await toggle(2)
    await expectChecks({ 2: false, 1: true })
  },
})

/**
 * `defaultExpanded` with data that arrives after mount (e.g. a query
 * resolving inside a dialog). The expansion state survives data changes:
 * the table's auto-reset (which would collapse everything back to the
 * initial state) is disabled.
 */
export const AsyncDefaultExpanded = meta.story({
  render: function Render() {
    const [data, setData] = useState<Array<OrgRow>>([])
    useEffect(() => {
      const timer = setTimeout(() => setData(orgData), 50)
      return () => clearTimeout(timer)
    }, [])
    return (
      <GridFrame>
        <DataGrid.Root<OrgRow>
          aria-label="Org"
          columns={orgColumns}
          data={data}
          getRowId={getOrgRowId}
          getSubRows={getOrgSubRows}
          defaultExpanded={true}
          isLoading={data.length === 0}
        />
      </GridFrame>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const table = canvas.getByRole('table')
    await waitFor(() =>
      expect(Number(table.getAttribute('aria-rowcount'))).toBe(8),
    )
    await new Promise((resolve) => setTimeout(resolve, 150))
    expect(Number(table.getAttribute('aria-rowcount'))).toBe(8)
    expect(canvas.getByText('Web')).toBeInTheDocument()
  },
})

type SetRows = (update: (rows: DemoRow[]) => DemoRow[]) => void

function useLoadMore(setRows: SetRows, pageSize: number, delay: number) {
  const [loading, setLoading] = useState(false)
  const loadMore = useCallback(() => {
    setLoading(true)
    setTimeout(() => {
      setRows((prev) => [...prev, ...makeRows(pageSize, prev.length)])
      setLoading(false)
    }, delay)
  }, [setRows, pageSize, delay])
  return [loading, loadMore] as const
}

/**
 * Consumer-driven infinite scroll. The grid calls `onLoadMore` near the end;
 * the consumer appends a page and toggles `isLoadingMore` / `hasNextPage`.
 */
export const InfiniteScroll = meta.story({
  render: function Render() {
    const [rows, setRows] = useState(() => makeRows(30))
    const [loading, loadMore] = useLoadMore(setRows, 30, 700)
    const hasNextPage = rows.length < 120

    return (
      <GridFrame>
        <DataGrid.Root<DemoRow>
          aria-label="People"
          columns={columns}
          data={rows}
          getRowId={getRowId}
          onLoadMore={loadMore}
          hasNextPage={hasNextPage}
          isLoadingMore={loading}
          count={{ label: people, total: 120 }}
        />
      </GridFrame>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const table = canvas.getByRole('table')
    const scroller = table.parentElement as HTMLElement
    expect(table).toHaveAttribute('aria-rowcount', '30')
    await canvas.findByText('30 of 120 people')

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
      <DataGrid.Root<DemoRow>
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

    fireEvent.doubleClick(handle)

    await waitFor(() =>
      expect(headerCell.getBoundingClientRect().width).toBeLessThan(startWidth),
    )
  },
})

const onColumnSizingChange = fn()

/**
 * Controlled column widths: the grid reports every drag, keyboard step and
 * auto-fit through `onColumnSizingChange`, so consumers can persist them.
 */
export const ControlledSizing = meta.story({
  render: function Render() {
    const [columnSizing, setColumnSizing] = useState<ColumnSizingState>({
      email: 160,
    })
    const handleChange = useCallback((sizing: ColumnSizingState) => {
      onColumnSizingChange(sizing)
      setColumnSizing(sizing)
    }, [])
    return (
      <GridFrame>
        <DataGrid.Root<DemoRow>
          aria-label="People"
          columns={columns}
          data={makeRows(50)}
          getRowId={getRowId}
          columnSizing={columnSizing}
          onColumnSizingChange={handleChange}
        />
      </GridFrame>
    )
  },
  play: async ({ canvasElement }) => {
    onColumnSizingChange.mockClear()
    const canvas = within(canvasElement)
    const emailButton = await canvas.findByRole('button', { name: /email/iu })
    const headerCell = emailButton.closest('th') as HTMLElement
    expect(headerCell.getBoundingClientRect().width).toBe(160)

    const handle = within(headerCell).getByRole('button', {
      name: /resize column/iu,
    })
    handle.focus()
    await userEvent.keyboard('{ArrowRight}')

    await waitFor(() =>
      expect(onColumnSizingChange).toHaveBeenLastCalledWith({ email: 168 }),
    )
    expect(headerCell.getBoundingClientRect().width).toBe(168)
  },
})

const fluidColumns = createDataGridColumns<DemoRow>([
  { accessorKey: 'name', header: 'Name', size: 140 },
  { accessorKey: 'email', header: 'Email', minSize: 120 },
  { accessorKey: 'role', header: 'Role', size: 100 },
])

/**
 * One column absorbs the leftover width. Dragging its handle starts from the
 * rendered width rather than the declared size, so nothing jumps.
 */
export const FluidColumn = meta.story({
  render: () => (
    <GridFrame>
      <DataGrid.Root<DemoRow>
        aria-label="People"
        columns={fluidColumns}
        data={makeRows(20)}
        getRowId={getRowId}
        fluidColumnId="email"
      />
    </GridFrame>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const emailButton = await canvas.findByRole('button', { name: /email/iu })
    const headerCell = emailButton.closest('th') as HTMLElement
    const startWidth = headerCell.getBoundingClientRect().width
    expect(startWidth).toBeGreaterThan(200)

    const handle = within(headerCell).getByRole('button', {
      name: /resize column/iu,
    })
    const startX = handle.getBoundingClientRect().left
    fireEvent.mouseDown(handle, { clientX: startX })
    fireEvent.mouseMove(document, { clientX: startX + 40 })
    fireEvent.mouseUp(document, { clientX: startX + 40 })

    await waitFor(() =>
      expect(headerCell.getBoundingClientRect().width).toBeCloseTo(
        startWidth + 40,
        0,
      ),
    )
  },
})

/**
 * Long cell values truncate with an ellipsis when the column is narrower than
 * the content. Truncation is anchored on the cell's `<span>`, so a single line
 * of text ellipsizes at any column width.
 */
export const Truncation = meta.story({
  render: () => (
    <GridFrame>
      <DataGrid.Root<TokenRow>
        aria-label="Publish history"
        columns={tokenColumns}
        data={makeTokenRows(20)}
        getRowId={getTokenRowId}
      />
    </GridFrame>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const cells = await canvas.findAllByText((content) =>
      content.startsWith(LONG_TOKEN),
    )
    const span = cells[0] as HTMLElement

    const style = getComputedStyle(span)
    expect(style.textOverflow).toBe('ellipsis')
    expect(style.whiteSpace).toBe('nowrap')
    expect(style.overflowX).toBe('hidden')
    expect(span.scrollWidth).toBeGreaterThan(span.clientWidth)
  },
})

/**
 * Empty state shown when there is no data and nothing is loading.
 */
export const Empty = meta.story({
  render: () => (
    <GridFrame>
      <DataGrid.Root<DemoRow>
        aria-label="People"
        columns={columns}
        data={[]}
        getRowId={getRowId}
        emptyState="No people yet."
        count={{ label: people }}
      />
    </GridFrame>
  ),
})

/**
 * Initial loading state shows skeleton rows while the first page is fetched.
 * `skeletonRows` controls how many are rendered (default 6).
 */
export const Loading = meta.story({
  render: () => (
    <GridFrame>
      <DataGrid.Root<DemoRow>
        aria-label="People"
        columns={columns}
        data={[]}
        getRowId={getRowId}
        isLoading
        skeletonRows={4}
      />
    </GridFrame>
  ),
  play: async ({ canvasElement }) => {
    await waitFor(() => {
      const skeleton = canvasElement.querySelector('div[aria-hidden="true"]')
      expect(skeleton).not.toBeNull()
      expect(skeleton?.children).toHaveLength(4)
    })
  },
})

function applyReorder<T extends { id: string }>(
  rows: readonly T[],
  { row, previous }: RowReorder<T>,
) {
  const rest = rows.filter((candidate) => candidate.id !== row.id)
  const at = previous ? rest.findIndex(({ id }) => id === previous.id) + 1 : 0
  return rest.toSpliced(at, 0, row)
}

const onRowReorder = fn()

const clearReorderSpy = () => {
  onRowReorder.mockClear()
}

function useReorderedRows(count: number) {
  const [rows, setRows] = useState(() => makeRows(count))
  const handleReorder = useCallback((move: RowReorder<DemoRow>) => {
    onRowReorder(move)
    setRows((current) => applyReorder(current, move))
  }, [])
  return [rows, setRows, handleReorder] as const
}

/** `onRowReorder` adds a drag handle column for pointer and keyboard reordering. */
export const Reorder = meta.story({
  beforeEach: clearReorderSpy,
  render: function Render() {
    const [rows, , handleReorder] = useReorderedRows(12)
    return (
      <GridFrame>
        <DataGrid.Root<DemoRow>
          aria-label="People"
          columns={columns}
          data={rows}
          getRowId={getRowId}
          onRowReorder={handleReorder}
        />
      </GridFrame>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await keyboardDragRow(canvas, 'Person 000', 2)
    await waitFor(() =>
      expect(onRowReorder).toHaveBeenCalledWith(
        expect.objectContaining({
          row: expect.objectContaining({ id: 'row-0' }),
          previous: expect.objectContaining({ id: 'row-2' }),
          next: expect.objectContaining({ id: 'row-3' }),
        }),
      ),
    )
    const names = canvas
      .getAllByRole('row')
      .slice(1, 4)
      .map((row) => within(row).getAllByRole('cell')[1]?.textContent)
    expect(names).toEqual(['Person 001', 'Person 002', 'Person 000'])
  },
})

/** Dragging toward the end of a lazily loaded list loads the next page mid-drag. */
export const ReorderAcrossPages = meta.story({
  beforeEach: clearReorderSpy,
  render: function Render() {
    const [rows, setRows, handleReorder] = useReorderedRows(10)
    const [loading, loadMore] = useLoadMore(setRows, 10, 150)
    const hasNextPage = rows.length < 40
    return (
      <GridFrame>
        <DataGrid.Root<DemoRow>
          aria-label="People"
          columns={columns}
          data={rows}
          getRowId={getRowId}
          onLoadMore={loadMore}
          hasNextPage={hasNextPage}
          isLoadingMore={loading}
          loadMoreThreshold={2}
          overscan={2}
          onRowReorder={handleReorder}
          count={{ label: people, total: 40 }}
        />
      </GridFrame>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('10 of 40 people')
    const drag = await startKeyboardDrag(canvas, 'Person 001')
    await drag.move(8)
    await canvas.findByText('20 of 40 people')
    await drag.move(4)
    await drag.drop()
    await waitFor(() => expect(onRowReorder).toHaveBeenCalledOnce())
    const [move] = onRowReorder.mock.calls[0] as [RowReorder<DemoRow>]
    expect(move.row.id).toBe('row-1')
    expect(Number(move.previous?.id.replace('row-', ''))).toBeGreaterThan(9)
  },
})

const nameRenders = new Map<string, number>()

const countedColumns = createDataGridColumns<DemoRow>([
  {
    accessorKey: 'name',
    header: 'Name',
    size: 180,
    cell: ({ row, getValue }) => {
      nameRenders.set(row.id, (nameRenders.get(row.id) ?? 0) + 1)
      return getValue<string>()
    },
  },
  { accessorKey: 'email', header: 'Email', size: 240 },
])

const stableRows = makeRows(200)
const freshRowProps = (row: DemoRow) => ({ title: row.role })

/** Rendered rows stay as they are while the grid scrolls or a row is dragged; a selection change still re-renders them. */
export const StableRows = meta.story({
  beforeEach: clearReorderSpy,
  render: () => (
    <GridFrame>
      <DataGrid.Root<DemoRow>
        aria-label="People"
        columns={countedColumns}
        data={stableRows}
        getRowId={getRowId}
        getRowProps={freshRowProps}
        enableRowSelection
        onRowReorder={onRowReorder}
      />
    </GridFrame>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const table = await canvas.findByRole('table', { name: 'People' })
    const firstRow = await within(table).findByText('Person 000')
    const rendersBefore = nameRenders.get('row-0')
    const scroller = table.parentElement as HTMLElement
    scroller.scrollTop = 200
    fireEvent.scroll(scroller)
    await within(table).findByText('Person 023')
    await keyboardDragRow(canvas, 'Person 008', 2)
    await waitFor(() => expect(onRowReorder).toHaveBeenCalled())
    expect(nameRenders.get('row-0')).toBe(rendersBefore)

    const row = within(firstRow.closest('tr') as HTMLElement)
    await userEvent.click(row.getByRole('checkbox'))
    expect(row.getByRole('checkbox')).toBeChecked()
    expect(nameRenders.get('row-0')).toBeGreaterThan(rendersBefore ?? 0)
  },
})

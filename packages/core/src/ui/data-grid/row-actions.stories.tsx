import { Pencil, Trash2 } from 'lucide-react'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'

import { createActionsColumn } from './actions-column.js'
import { createDataGridColumns } from './data-grid-columns.js'
import * as DataGrid from './namespace.js'

interface Row {
  id: string
  name: string
}

const onEdit = fn()
const onDelete = fn()
const onRowClick = fn()

const rows: Row[] = [
  { id: '1', name: 'Ada' },
  { id: '2', name: 'Grace' },
]

const columns = createDataGridColumns<Row>([
  { accessorKey: 'name', header: 'Name' },
  createActionsColumn<Row>((row) => [
    {
      id: 'edit',
      label: 'Edit',
      icon: <Pencil />,
      onSelect: () => onEdit(row.id),
    },
    {
      id: 'delete',
      label: 'Delete',
      icon: <Trash2 />,
      tone: 'destructive',
      onSelect: () => onDelete(row.id),
    },
  ]),
])

const meta = preview.meta({
  title: 'UI/DataGrid/RowActions',
  component: DataGrid.RowActions,
  parameters: { layout: 'padded' },
  beforeEach: () => {
    onEdit.mockClear()
    onDelete.mockClear()
    onRowClick.mockClear()
  },
})

/** The menu opens without activating the row, and items call back with the row that opened it. */
export const Default = meta.story({
  render: () => (
    <div style={{ height: 240 }}>
      <DataGrid.Root
        columns={columns}
        data={rows}
        getRowId={(row) => row.id}
        getRowProps={(row) => ({ onClick: () => onRowClick(row.id) })}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    const [first, second] = canvas.getAllByRole('button', { name: 'Actions' })
    await userEvent.click(first!)
    await userEvent.click(await body.findByRole('menuitem', { name: 'Delete' }))
    await expect(onDelete).toHaveBeenCalledWith('1')
    await waitFor(() => expect(body.queryByRole('menu')).toBeNull())

    await userEvent.click(second!)
    await userEvent.click(await body.findByRole('menuitem', { name: 'Edit' }))
    await expect(onEdit).toHaveBeenCalledWith('2')
    await expect(onRowClick).not.toHaveBeenCalled()
  },
})

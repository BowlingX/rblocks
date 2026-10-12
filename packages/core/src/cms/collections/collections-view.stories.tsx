import { type ComponentProps, useState } from 'react'

import { generateNKeysBetween } from 'fractional-indexing'
import {
  expect,
  fireEvent,
  fn,
  userEvent,
  waitFor,
  within,
} from 'storybook/test'

import preview from '#.storybook/preview'
import { adminStoryDecorators } from '#app/admin/__fixtures__/admin-story-providers.jsx'
import {
  ADMIN_SESSION,
  sessionHandler,
} from '#app/auth/__fixtures__/auth-story-mocks.jsx'
import {
  WorkspaceConfigProvider,
  type WorkspaceConfigValue,
} from '#app/workspace-config.jsx'
import { keyboardDragRow } from '#ui/data-grid/data-grid.story-fixtures.js'

import {
  collectionStoryHandlers,
  seedItems,
  storyCollections,
} from './__fixtures__/collection-story-mocks.js'
import { CollectionsView } from './collections-view.js'

const onWrite = fn()

const workspaceConfig: WorkspaceConfigValue = {
  schemaRegistry: {},
  componentRegistry: {},
  collections: storyCollections,
}

type StoryCollection = keyof typeof storyCollections

const DemoAnchor = ({ children, ...props }: ComponentProps<'a'>) => (
  <a {...props}>{children}</a>
)

function CollectionsDemo({ initial }: { initial: StoryCollection }) {
  const [collection, setCollection] = useState<StoryCollection>(initial)
  const [itemId, setItemId] = useState<string | null>(null)
  return (
    <div style={{ blockSize: '100vh' }}>
      <CollectionsView
        collections={Object.values(storyCollections)}
        collection={storyCollections[collection]}
        itemId={itemId}
        renderCollectionLink={(name) => (
          <DemoAnchor
            href={`#${name}`}
            onClick={(event) => {
              event.preventDefault()
              setCollection(name as StoryCollection)
              setItemId(null)
            }}
          />
        )}
        onOpenItem={setItemId}
      />
    </div>
  )
}

/**
 * The CMS view: collections beside the items of the active one, with the open item in a drawer over the grid. Sortable collections reorder by dragging, also across lazily loaded pages.
 */
const meta = preview.meta({
  title: 'CMS/Collections/CollectionsView',
  parameters: { layout: 'fullscreen' },
  beforeEach({ msw }) {
    onWrite.mockClear()
    msw.use(
      sessionHandler(ADMIN_SESSION),
      ...collectionStoryHandlers(seedItems(60, 70), { onWrite }),
    )
  },
  decorators: [
    (Story) => (
      <WorkspaceConfigProvider value={workspaceConfig}>
        <Story />
      </WorkspaceConfigProvider>
    ),
    ...adminStoryDecorators,
  ],
})

async function findGrid(
  canvas: ReturnType<typeof within>,
  name: string,
  firstRow: string,
) {
  const table = await canvas.findByRole('table', { name }, { timeout: 10_000 })
  await within(table).findByText(firstRow, {}, { timeout: 10_000 })
  return table
}

async function openPosts(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  return { canvas, table: await findGrid(canvas, 'Blog posts', 'Post 059') }
}

const rowOf = (table: HTMLElement, text: string) =>
  within(within(table).getByText(text).closest('tr') as HTMLElement)

function scrollGrid(table: HTMLElement, rows: number) {
  const scroller = table.parentElement as HTMLElement
  scroller.scrollTop = rows * 44
  fireEvent.scroll(scroller)
}

let changedElsewhere: ReturnType<typeof seedItems> = []

/** A collection shows the latest item states when opened again, e.g. after a publish while another collection was open. */
export const RevalidatesOnReturn = meta.story({
  render: () => <CollectionsDemo initial="posts" />,
  beforeEach({ msw }) {
    changedElsewhere = seedItems(60, 70)
    msw.use(...collectionStoryHandlers(changedElsewhere))
  },
  play: async ({ canvasElement }) => {
    const { canvas, table } = await openPosts(canvasElement)
    await expect(rowOf(table, 'Post 059').getByText('Draft')).toBeVisible()

    await userEvent.click(canvas.getByRole('link', { name: /Categories/u }))
    await findGrid(canvas, 'Categories', 'Category 000')
    const post = changedElsewhere.find((item) => item.rowId === 'posts-059')!
    post.status = 'published'

    await userEvent.click(canvas.getByRole('link', { name: /Blog posts/u }))
    const returned = await findGrid(canvas, 'Blog posts', 'Post 059')
    await waitFor(() =>
      expect(rowOf(returned, 'Post 059').getByText('Live')).toBeVisible(),
    )
  },
})

/** Opening an item edits it in the drawer; a save sends the revision it was opened at and closes the drawer. */
export const EditItem = meta.story({
  render: () => <CollectionsDemo initial="posts" />,
  play: async ({ canvasElement }) => {
    const { canvas } = await openPosts(canvasElement)
    await userEvent.click(canvas.getByText('Post 058'))
    const drawer = await canvas.findByRole('dialog', { name: 'Post 058' })
    const title = within(drawer).getByRole('textbox', { name: 'Title' })
    await userEvent.clear(title)
    await userEvent.type(title, 'Hello world')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(onWrite).toHaveBeenCalledWith(
        'update',
        expect.objectContaining({ id: 'posts-058', revision: 1 }),
      ),
    )
    await canvas.findByRole('cell', { name: 'Hello world' })
    await waitFor(() => expect(canvas.queryByRole('dialog')).toBeNull())
  },
})

/** Reference fields list the titles of the items they point at; items that no longer exist read as missing. */
export const ReferenceColumn = meta.story({
  render: () => <CollectionsDemo initial="posts" />,
  play: async ({ canvasElement }) => {
    const { canvas } = await openPosts(canvasElement)
    const [category] = canvas.getAllByRole('cell', { name: 'Category 002' })
    await expect(category).toBeVisible()
    await expect(
      canvas.getByRole('cell', { name: 'Missing item' }),
    ).toBeVisible()
  },
})

/** A new item opens as a draft; creating it closes the drawer. */
export const CreateItem = meta.story({
  render: () => <CollectionsDemo initial="posts" />,
  play: async ({ canvasElement }) => {
    const { canvas } = await openPosts(canvasElement)
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Add item' }),
    )
    const drawer = await canvas.findByRole('dialog', { name: 'New item' })
    await userEvent.type(
      within(drawer).getByRole('textbox', { name: 'Title' }),
      'Launch',
    )
    await userEvent.type(
      within(drawer).getByRole('textbox', { name: 'Slug' }),
      'launch',
    )
    await userEvent.click(
      within(drawer).getByRole('button', { name: 'Create' }),
    )
    await canvas.findByRole('cell', { name: 'Launch' })
    await waitFor(() => expect(canvas.queryByRole('dialog')).toBeNull())
    expect(onWrite).toHaveBeenCalledWith(
      'create',
      expect.objectContaining({ collection: 'posts' }),
    )
  },
})

/** Dragging past the first page loads the next one mid-drag; the row lands among rows that were not loaded when the drag started. */
export const ReorderAcrossPages = meta.story({
  render: () => <CollectionsDemo initial="categories" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const table = await findGrid(canvas, 'Categories', 'Category 000')
    scrollGrid(table, 40)
    await canvas.findByText('Category 045')
    await keyboardDragRow(canvas, 'Category 045', 10)
    await waitFor(() =>
      expect(onWrite).toHaveBeenCalledWith('move', expect.anything()),
    )
    const rows = within(table).getAllByRole('row')
    const position = (name: string) =>
      rows.findIndex((row) => within(row).queryByText(name))
    await waitFor(() =>
      expect(position('Category 045')).toBeGreaterThan(
        position('Category 050'),
      ),
    )
  },
})

const CATEGORY_KEYS = generateNKeysBetween(null, null, 70)

/** A drop after the last loaded row reads the next item's order key first, so the row does not jump past items that are still loading. */
export const DropAfterLoadedRows = meta.story({
  beforeEach({ msw }) {
    msw.use(
      ...collectionStoryHandlers(seedItems(0, 70), {
        onWrite,
        holdNextPages: true,
      }),
    )
  },
  render: () => <CollectionsDemo initial="categories" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const table = await findGrid(canvas, 'Categories', 'Category 000')
    scrollGrid(table, 50)
    await canvas.findByText('Category 049')
    await keyboardDragRow(canvas, 'Category 047', 4)
    await waitFor(() =>
      expect(onWrite).toHaveBeenCalledWith('move', expect.anything()),
    )
    const [, move] = onWrite.mock.calls.find(([kind]) => kind === 'move') as [
      string,
      { orderIndex: string },
    ]
    expect(move.orderIndex > CATEGORY_KEYS[49]!).toBe(true)
    expect(move.orderIndex < CATEGORY_KEYS[50]!).toBe(true)
  },
})

/** Without write access the view only lists and shows items. */
export const ReadOnly = meta.story({
  beforeEach({ msw }) {
    msw.use(sessionHandler({ ...ADMIN_SESSION, permissions: ['content_read'] }))
  },
  render: () => <CollectionsDemo initial="categories" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await findGrid(canvas, 'Categories', 'Category 000')
    expect(canvas.queryByRole('button', { name: 'Add item' })).toBeNull()
    expect(canvas.queryByRole('button', { name: 'Drag to reorder' })).toBeNull()
    expect(canvas.queryByRole('checkbox')).toBeNull()
  },
})

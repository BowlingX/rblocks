import { type ComponentProps, useState } from 'react'

import type { RequestHandler } from 'msw'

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
import { waitForFocusWithin } from '#ui/__fixtures__/wait-for-focus.js'
import {
  keyboardDragRow,
  startKeyboardDrag,
} from '#ui/data-grid/data-grid.story-fixtures.js'

import {
  collectionStoryHandlers,
  itemHistoryHandlers,
  seedItems,
  seedTopics,
  seedTopicTree,
  storyCollections,
  TOPIC_KEYS,
  TOPIC_VERSIONS,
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

function CollectionsDemo({
  initial,
  initialTrash = false,
}: {
  initial: StoryCollection
  initialTrash?: boolean
}) {
  const [collection, setCollection] = useState<StoryCollection>(initial)
  const [itemId, setItemId] = useState<string | null>(null)
  const [trash, setTrash] = useState(initialTrash)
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
        trash={trash}
        onTrashChange={setTrash}
      />
    </div>
  )
}

/** The CMS view: collections beside the active one's items, the open item in a drawer. */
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

/** A collection shows the latest item states when opened again. */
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

/** A post without a cover opens unchanged: the default the form fills in for the missing field is no edit. */
export const OpensUnchanged = meta.story({
  render: () => <CollectionsDemo initial="posts" />,
  play: async ({ canvasElement }) => {
    const { canvas } = await openPosts(canvasElement)
    await userEvent.click(canvas.getByText('Post 058'))
    const drawer = await canvas.findByRole('dialog', { name: 'Post 058' })
    await within(drawer).findByRole('textbox', { name: 'Title' })
    await expect(
      within(drawer).getByRole('button', { name: 'Version history' }),
    ).toBeEnabled()
    await expect(
      within(drawer).getByRole('button', { name: 'Save' }),
    ).toBeDisabled()
  },
})

async function openRowMenu(
  canvasElement: HTMLElement,
  table: HTMLElement,
  title: string,
) {
  await userEvent.click(
    rowOf(table, title).getByRole('button', { name: 'Actions' }),
  )
  return within(
    await within(canvasElement.ownerDocument.body).findByRole('menu'),
  )
}

async function restoreOlderVersion(
  canvasElement: HTMLElement,
  table: HTMLElement,
  title: string,
) {
  const body = within(canvasElement.ownerDocument.body)
  const menu = await openRowMenu(canvasElement, table, title)
  await userEvent.click(menu.getByRole('menuitem', { name: 'History…' }))
  const dialog = await body.findByRole('dialog', { name: 'Version history' })
  const [, older] = await within(dialog).findAllByRole('button', {
    name: 'Actions',
  })
  await userEvent.click(older!)
  await userEvent.click(await body.findByRole('menuitem', { name: 'Restore' }))
  await userEvent.click(
    within(await body.findByRole('alertdialog')).getByRole('button', {
      name: 'Restore',
    }),
  )
  return body
}

async function restoreAtRoot(body: ReturnType<typeof within>) {
  const dialog = await body.findByRole('dialog', { name: 'Choose a location' })
  const location = await within(dialog).findByText('Location')
  await waitForFocusWithin(dialog)
  await userEvent.click(location)
  await userEvent.click(await body.findByRole('treeitem', { name: /root/iu }))
  await userEvent.click(body.getByRole('button', { name: 'Restore' }))
}

/** "History…" lists a post's published versions; restoring one saves its data into the draft. */
export const ItemHistory = meta.story({
  render: () => <CollectionsDemo initial="posts" />,
  beforeEach({ msw }) {
    msw.use(...itemHistoryHandlers())
  },
  play: async ({ canvasElement }) => {
    const { table } = await openPosts(canvasElement)
    await restoreOlderVersion(canvasElement, table, 'Post 059')
    await waitFor(() =>
      expect(onWrite).toHaveBeenCalledWith(
        'update',
        expect.objectContaining({
          id: 'posts-059',
          data: expect.objectContaining({ title: 'First title' }),
        }),
      ),
    )
  },
})

function seedPublishStates() {
  const items = seedItems(60, 0)
  const item = (rowId: string) => items.find((row) => row.rowId === rowId)!
  item('posts-056').pendingOperation = 'publish_content'
  item('posts-057').pendingOperation = 'unpublish'
  return items
}

async function rowMenuItems(
  canvasElement: HTMLElement,
  table: HTMLElement,
  title: string,
) {
  const menu = await openRowMenu(canvasElement, table, title)
  const items = menu
    .getAllByRole('menuitem')
    .map((menuItem) => menuItem.textContent)
  await userEvent.keyboard('{Escape}')
  await waitFor(() =>
    expect(
      within(canvasElement.ownerDocument.body).queryByRole('menu'),
    ).toBeNull(),
  )
  return items
}

/** Rows show a queued publish or unpublish; the menu queues what an item's publish state lacks: publishing a draft taken offline, or cancelling a queued unpublish. */
export const PublishActions = meta.story({
  render: () => <CollectionsDemo initial="posts" />,
  beforeEach({ msw }) {
    msw.use(...collectionStoryHandlers(seedPublishStates(), { onWrite }))
  },
  play: async ({ canvasElement }) => {
    const { table } = await openPosts(canvasElement)
    await expect(rowOf(table, 'Post 056').getByText('Publishing')).toBeVisible()
    await expect(
      rowOf(table, 'Post 057').getByText('Unpublishing'),
    ).toBeVisible()
    await expect(await rowMenuItems(canvasElement, table, 'Post 056')).toEqual([
      'Edit',
      'History…',
      'Delete',
    ])
    await expect(await rowMenuItems(canvasElement, table, 'Post 057')).toEqual([
      'Edit',
      'History…',
      'Cancel unpublish',
      'Delete',
    ])
    await expect(await rowMenuItems(canvasElement, table, 'Post 058')).toEqual([
      'Edit',
      'History…',
      'Publish',
      'Unpublish',
      'Delete',
    ])

    const menu = await openRowMenu(canvasElement, table, 'Post 059')
    await userEvent.click(menu.getByRole('menuitem', { name: 'Publish' }))
    await waitFor(() =>
      expect(onWrite).toHaveBeenCalledWith('publish', { id: 'posts-059' }),
    )
    await within(canvasElement.ownerDocument.body).findByText(
      'Publishing with the next publish',
    )
  },
})

function seedTrash() {
  const items = seedItems(60, 0)
  const item = (rowId: string) => items.find((row) => row.rowId === rowId)!
  item('posts-058').deletedAt = '2026-10-02T10:00:00Z'
  item('posts-052').deletedAt = '2026-10-01T10:00:00Z'
  item('posts-051').draftData['slug'] = 'post-52'
  return items
}

const trashStory = {
  render: () => <CollectionsDemo initial="posts" initialTrash />,
  beforeEach: ({
    msw,
  }: {
    msw: { use: (...handlers: RequestHandler[]) => void }
  }) => msw.use(...collectionStoryHandlers(seedTrash(), { onWrite })),
}

const topicsStory = {
  render: () => <CollectionsDemo initial="topics" />,
  beforeEach: ({
    msw,
  }: {
    msw: { use: (...handlers: RequestHandler[]) => void }
  }) => msw.use(...collectionStoryHandlers(seedTopics(), { onWrite })),
}

async function trashRowAction(
  canvasElement: HTMLElement,
  title: string,
  action: string,
) {
  const canvas = within(canvasElement)
  const body = within(canvasElement.ownerDocument.body)
  const table = await findGrid(canvas, 'Deleted items', title)
  const menu = await openRowMenu(canvasElement, table, title)
  await userEvent.click(menu.getByRole('menuitem', { name: action }))
  return { canvas, body }
}

async function confirmPurge(canvasElement: HTMLElement, name?: string) {
  const body = within(canvasElement.ownerDocument.body)
  const dialog = await body.findByRole('alertdialog', { name })
  await userEvent.click(
    await within(dialog).findByRole('button', { name: 'Delete permanently' }),
  )
  return body
}

async function editInDrawer(
  canvasElement: HTMLElement,
  field: string,
  value: string,
) {
  const { canvas } = await openPosts(canvasElement)
  await userEvent.click(canvas.getByText('Post 058'))
  const drawer = await canvas.findByRole('dialog', { name: 'Post 058' })
  const input = within(drawer).getByRole('textbox', { name: field })
  await userEvent.clear(input)
  await userEvent.type(input, value)
  await userEvent.click(within(drawer).getByRole('button', { name: 'Save' }))
  return { canvas, input }
}

/** Restore deleted items, or delete those that are not live permanently. */
export const Trash = meta.story({
  ...trashStory,
  play: async ({ canvasElement }) => {
    const { canvas } = await trashRowAction(
      canvasElement,
      'Post 058',
      'Restore',
    )
    await waitFor(() =>
      expect(onWrite).toHaveBeenCalledWith(
        'restore',
        expect.objectContaining({ id: 'posts-058' }),
      ),
    )
    await waitFor(() => expect(canvas.queryByText('Post 058')).toBeNull())

    await trashRowAction(canvasElement, 'Post 052', 'Delete permanently')
    await confirmPurge(canvasElement)
    await waitFor(() =>
      expect(onWrite).toHaveBeenCalledWith(
        'purge',
        expect.objectContaining({ id: 'posts-052' }),
      ),
    )
  },
})

/** Emptying the trash deletes every deleted item permanently, except those still live, and closes the open item. */
export const EmptyTrash = meta.story({
  ...trashStory,
  beforeEach({ msw }) {
    const items = seedTrash()
    const live = items.find((row) => row.rowId === 'posts-055')!
    live.deletedAt = '2026-10-03T10:00:00Z'
    live.publishedAt = '2026-09-01T10:00:00Z'
    msw.use(...collectionStoryHandlers(items, { onWrite }))
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const table = await findGrid(canvas, 'Deleted items', 'Post 058')
    await userEvent.click(within(table).getByText('Post 058'))
    await canvas.findByRole('dialog', { name: 'Post 058' })
    await userEvent.click(canvas.getByRole('button', { name: 'Empty trash' }))
    const body = await confirmPurge(canvasElement, 'Empty the trash?')

    await waitFor(() =>
      expect(onWrite).toHaveBeenCalledWith('emptyTrash', {
        collection: 'posts',
      }),
    )
    await body.findByText('2 items deleted permanently')
    await waitFor(() =>
      expect(canvas.queryByRole('dialog', { name: 'Post 058' })).toBeNull(),
    )
    await waitFor(() =>
      expect(within(table).queryByText('Post 058')).toBeNull(),
    )
    await expect(within(table).getByText('Post 055')).toBeVisible()
  },
})

/** A deleted item that is not live can be deleted permanently from its panel, which then closes. */
export const PurgeFromPanel = meta.story({
  ...trashStory,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const table = await findGrid(canvas, 'Deleted items', 'Post 052')
    await userEvent.click(within(table).getByText('Post 052'))
    const drawer = await canvas.findByRole('dialog', { name: 'Post 052' })
    await userEvent.click(
      await within(drawer).findByRole('button', { name: 'Delete permanently' }),
    )
    await confirmPurge(canvasElement)

    await waitFor(() =>
      expect(onWrite).toHaveBeenCalledWith(
        'purge',
        expect.objectContaining({ id: 'posts-052' }),
      ),
    )
    await waitFor(() =>
      expect(canvas.queryByRole('dialog', { name: 'Post 052' })).toBeNull(),
    )
  },
})

/** Restoring an item whose unique value was taken asks for a new value first. */
export const RestoreConflict = meta.story({
  ...trashStory,
  play: async ({ canvasElement }) => {
    const { body } = await trashRowAction(canvasElement, 'Post 052', 'Restore')
    const dialog = await body.findByRole('dialog', {
      name: 'Restore “Post 052”',
    })
    const usage = await body.findByText(/Slug is used by “Post 051”\./u)
    await waitFor(() => expect(usage).toBeVisible())
    const slug = within(dialog).getByRole('textbox', { name: 'Slug' })
    await expect(slug).toHaveValue('post-52-2')
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Restore' }),
    )
    await waitFor(() =>
      expect(onWrite).toHaveBeenLastCalledWith(
        'restore',
        expect.objectContaining({
          id: 'posts-052',
          data: expect.objectContaining({ slug: 'post-52-2' }),
        }),
      ),
    )
    await waitFor(() =>
      expect(
        body.queryByRole('dialog', { name: 'Restore “Post 052”' }),
      ).toBeNull(),
    )
  },
})

/** Saving a unique value another item holds marks the field until it changes again. */
export const SaveConflict = meta.story({
  render: () => <CollectionsDemo initial="posts" />,
  play: async ({ canvasElement }) => {
    const { input } = await editInDrawer(canvasElement, 'Slug', 'post-57')
    await waitFor(() => expect(input).toHaveAttribute('aria-invalid', 'true'))
    await userEvent.hover(
      within(input.parentElement!).getByRole('button', {
        name: 'Error message',
      }),
    )
    await within(canvasElement.ownerDocument.body).findByText(
      'Already used by “Post 057”.',
    )
    await userEvent.tripleClick(input)
    await userEvent.paste('post-58')
    await waitFor(() => expect(input).not.toHaveAttribute('aria-invalid'))
  },
})

/** A save sends the revision the item was opened at and closes the drawer. */
export const EditItem = meta.story({
  render: () => <CollectionsDemo initial="posts" />,
  play: async ({ canvasElement }) => {
    const { canvas } = await editInDrawer(canvasElement, 'Title', 'Hello world')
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

/** Reference columns list the referenced titles, marking missing items. */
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

/** A field named `status` gets its own column next to the publish status. */
export const StatusField = meta.story({
  render: () => <CollectionsDemo initial="posts" />,
  play: async ({ canvasElement }) => {
    const { table } = await openPosts(canvasElement)
    const grid = within(table)
    await expect(
      grid.getByRole('columnheader', { name: 'Status' }),
    ).toBeVisible()
    await expect(
      grid.getByRole('columnheader', { name: 'Review status' }),
    ).toBeVisible()
    await expect(rowOf(table, 'Post 059').getByText('Approved')).toBeVisible()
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

/** Dragging past the first page loads the next one mid-drag. */
export const ReorderAcrossPages = meta.story({
  render: () => <CollectionsDemo initial="categories" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const table = await findGrid(canvas, 'Categories', 'Category 000')
    scrollGrid(table, 40)
    await canvas.findByText('Category 045')
    const drag = await startKeyboardDrag(canvas, 'Category 045')
    await drag.move(4)
    await canvas.findByText('Category 050')
    await drag.move(6)
    await drag.drop()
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

/** A drop after the last loaded row reads the next item's order key first. */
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

/** A `parentField` collection lists as a tree; dragging reorders an item among its siblings. */
export const Tree = meta.story({
  ...topicsStory,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const table = await findGrid(canvas, 'Topics', 'Topic A2x')
    await userEvent.click(
      rowOf(table, 'Topic A2').getByRole('button', { name: 'Collapse row' }),
    )
    await waitFor(() =>
      expect(within(table).queryByText('Topic A2x')).toBeNull(),
    )
    await userEvent.click(
      rowOf(table, 'Topic A2').getByRole('button', { name: 'Expand row' }),
    )
    await within(table).findByText('Topic A2x')

    await keyboardDragRow(canvas, 'Topic A1', 1)
    await keyboardDragRow(canvas, 'Topic A1', 2)
    await waitFor(() =>
      expect(onWrite).toHaveBeenCalledWith('move', expect.anything()),
    )
    const moves = onWrite.mock.calls.filter(([kind]) => kind === 'move')
    expect(moves).toHaveLength(1)
    const [[, move]] = moves as [[string, { orderIndex: string }]]
    expect(move.orderIndex > TOPIC_KEYS[2]!).toBe(true)
    expect(move.orderIndex < TOPIC_KEYS[4]!).toBe(true)
    const position = (name: string) =>
      within(table)
        .getAllByRole('row')
        .findIndex((row) => within(row).queryByText(name))
    await waitFor(() =>
      expect(position('Topic A1')).toBeGreaterThan(position('Topic A2x')),
    )
  },
})

/** A large tree loads page by page in tree order. */
export const TreeAcrossPages = meta.story({
  beforeEach({ msw }) {
    msw.use(...collectionStoryHandlers(seedTopicTree(3, 60), { onWrite }))
  },
  render: () => <CollectionsDemo initial="topics" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const table = await findGrid(canvas, 'Topics', 'Topic R0.0')
    expect(within(table).queryByText('Topic R1')).toBeNull()
    scrollGrid(table, 45)
    await within(table).findByText('Topic R0.55')
    scrollGrid(table, 60)
    await within(table).findByText('Topic R1.0')
    await userEvent.click(
      rowOf(table, 'Topic R1').getByRole('button', { name: 'Collapse row' }),
    )
    await waitFor(() =>
      expect(within(table).queryByText('Topic R1.0')).toBeNull(),
    )
  },
})

/** Restoring a trash item whose parent stays deleted asks where it goes. */
export const TrashTree = meta.story({
  beforeEach({ msw }) {
    const items = seedTopics()
    for (const item of items.slice(0, 5)) {
      item.deletedAt = '2026-10-03T10:00:00Z'
    }
    msw.use(...collectionStoryHandlers(items, { onWrite }))
  },
  render: () => <CollectionsDemo initial="topics" initialTrash />,
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const table = await findGrid(
      within(canvasElement),
      'Deleted items',
      'Topic A',
    )
    expect(within(table).queryByText('Topic A2')).toBeNull()
    await userEvent.click(
      rowOf(table, 'Topic A').getByRole('button', { name: 'Expand row' }),
    )
    await trashRowAction(canvasElement, 'Topic A2', 'Restore')
    await restoreAtRoot(body)
    await waitFor(() =>
      expect(onWrite).toHaveBeenLastCalledWith(
        'restore',
        expect.objectContaining({ id: 'topics-002', toRoot: true }),
      ),
    )
    await waitFor(() =>
      expect(within(table).queryByText('Topic A2')).toBeNull(),
    )
  },
})

/** Restoring a version whose parent is gone asks where the item goes. */
export const ItemHistoryParentGone = meta.story({
  beforeEach({ msw }) {
    msw.use(
      ...collectionStoryHandlers(seedTopics(), { onWrite }),
      ...itemHistoryHandlers(TOPIC_VERSIONS),
    )
  },
  render: () => <CollectionsDemo initial="topics" />,
  play: async ({ canvasElement }) => {
    const table = await findGrid(within(canvasElement), 'Topics', 'Topic A2x')
    const body = await restoreOlderVersion(canvasElement, table, 'Topic A2x')
    await restoreAtRoot(body)
    await waitFor(() =>
      expect(onWrite).toHaveBeenLastCalledWith(
        'update',
        expect.objectContaining({
          id: 'topics-003',
          data: { name: 'Topic A2x first', parent: null },
        }),
      ),
    )
    await waitFor(() =>
      expect(
        body.queryByRole('dialog', { name: 'Version history' }),
      ).toBeNull(),
    )
  },
})

/** The parent picker of a new item lists the items created since the tree was last read. */
export const ParentPickerAfterCreate = meta.story({
  ...topicsStory,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await findGrid(canvas, 'Topics', 'Topic A2x')
    const openParentTree = async () => {
      await userEvent.click(canvas.getByRole('button', { name: 'Add item' }))
      const drawer = await canvas.findByRole('dialog', { name: 'New item' })
      await userEvent.click(
        within(drawer).getByRole('button', { name: 'Show options' }),
      )
      return { drawer, tree: within(await body.findByRole('tree')) }
    }
    const first = await openParentTree()
    await first.tree.findByText('Topic B')
    await userEvent.keyboard('{Escape}')
    await userEvent.type(
      within(first.drawer).getByRole('textbox', { name: 'Name' }),
      'Topic C',
    )
    await userEvent.click(
      within(first.drawer).getByRole('button', { name: 'Create' }),
    )
    await waitFor(() => expect(canvas.queryByRole('dialog')).toBeNull())

    const second = await openParentTree()
    await expect(await second.tree.findByText('Topic C')).toBeInTheDocument()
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

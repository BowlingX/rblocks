import { useCallback, useState } from 'react'

import { HttpResponse } from 'msw/http'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import type { AssetTreeChangedSubscription } from '#cms/static/__mocks__/msw.js'

import preview from '#.storybook/preview'
import { StoryApolloProvider } from '#cms/apollo/apollo-provider.story-fixtures.jsx'
import { openSubscriptions } from '#cms/apollo/apollo.story-fixtures.js'
import { deleteAssetNodeHandler } from '#cms/assets/gallery/__fixtures__/gallery-story-mocks.js'
import { nodeUsagesHandler } from '#cms/references/references.story-fixtures.jsx'
import {
  mockAddAssetFolderMutationBlocks,
  mockAssetTreeChangedSubscriptionBlocks,
  mockFetchAssetFolderSubtreeQueryBlocks,
  mockRenameAssetNodeMutationBlocks,
} from '#cms/static/__mocks__/msw.js'
import { Toast } from '#ui/toast'

import { AssetGalleryTree } from './asset-gallery-tree.js'

function folderRowFixture(fields: {
  rowId: string
  parentId?: string | null
  slug: string
  orderIndex: string
  sortPath?: string
  name: string
}) {
  return {
    __typename: 'AssetFolder' as const,
    rowId: fields.rowId,
    parentId: fields.parentId ?? null,
    slug: fields.slug,
    slugPath: fields.slug,
    orderIndex: fields.orderIndex,
    sortPath: fields.sortPath ?? fields.orderIndex,
    name: fields.name,
    nodeType: 'folder' as const,
  }
}

const marketing = folderRowFixture({
  rowId: 'folder-marketing',
  slug: 'marketing',
  orderIndex: 'a0',
  name: 'Marketing',
})
const logos = folderRowFixture({
  rowId: 'folder-logos',
  parentId: 'folder-marketing',
  slug: 'logos',
  orderIndex: 'a0',
  sortPath: 'a0.a0',
  name: 'Logos',
})
const products = folderRowFixture({
  rowId: 'folder-products',
  slug: 'products',
  orderIndex: 'a1',
  name: 'Products',
})

const rowsById = new Map(
  [marketing, logos, products].map((row) => [row.rowId, row]),
)

let extraRows: ReturnType<typeof folderRowFixture>[] = []

const selectSpy = fn()
const dropSpy = fn()
const addSpy = fn()
const renameSpy = fn()
const deleteSpy = fn()

const treeChanges = openSubscriptions<AssetTreeChangedSubscription>()

const handlers = [
  nodeUsagesHandler([]),
  mockFetchAssetFolderSubtreeQueryBlocks(() =>
    HttpResponse.json({
      data: {
        subtree: {
          __typename: 'AssetTreeConnection' as const,
          nodes: [marketing, logos, products, ...extraRows],
        },
      },
    }),
  ),
  mockAddAssetFolderMutationBlocks(({ variables }) => {
    addSpy(variables)
    const created = folderRowFixture({
      rowId: 'folder-created',
      parentId: variables.parentId ?? null,
      slug: 'created',
      orderIndex: 'a2',
      name: String(variables.name ?? ''),
    })
    extraRows = [created]
    return HttpResponse.json({
      data: {
        created: {
          __typename: 'AddAssetNodePayload' as const,
          result: created,
        },
      },
    })
  }),
  mockRenameAssetNodeMutationBlocks(({ variables }) => {
    renameSpy(variables)
    const row = rowsById.get(String(variables.rowId)) ?? marketing
    return HttpResponse.json({
      data: {
        renameAssetNodeName: {
          __typename: 'RenameAssetNodeNamePayload' as const,
          result: { ...row, name: String(variables.name) },
        },
      },
    })
  }),
  deleteAssetNodeHandler(deleteSpy),
  mockAssetTreeChangedSubscriptionBlocks(treeChanges.resolver),
]

const FRAME_STYLE = {
  width: '18rem',
  height: '24rem',
  display: 'flex',
} as const

function TreePanelHost({
  readOnly,
  dimmed,
}: {
  readOnly?: boolean
  dimmed?: boolean
}) {
  const [selected, setSelected] = useState<string | null>(null)
  const handleSelect = useCallback((id: string | null) => {
    selectSpy(id)
    setSelected(id)
  }, [])
  return (
    <div style={FRAME_STYLE}>
      <AssetGalleryTree
        selectedFolderId={selected}
        onSelectFolder={handleSelect}
        onDropAsset={dropSpy}
        readOnly={readOnly}
        dimmed={dimmed}
      />
    </div>
  )
}

/**
 * The gallery folder panel over a mocked folders-only subtree, covering
 * selection, inline rename, per-row actions and folder creation. Native
 * drag & drop is not play-testable; dispatch rules are pinned in
 * `use-asset-gallery-tree.spec.ts` and `asset-drop.spec.ts`.
 */
const meta = preview.meta({
  title: 'CMS/Assets/AssetGalleryTree',
  component: AssetGalleryTree,
  parameters: {
    layout: 'centered',
  },
  beforeEach({ msw }) {
    msw.use(...handlers)
  },
  decorators: [
    (Story) => (
      <StoryApolloProvider>
        <Toast.Provider>
          <Story />
        </Toast.Provider>
      </StoryApolloProvider>
    ),
  ],
})

async function awaitTree(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  await waitFor(
    () => expect(canvas.getByText('Marketing')).toBeInTheDocument(),
    { timeout: 10000 },
  )
  return canvas
}

function folderRowElement(canvas: ReturnType<typeof within>, name: string) {
  const row = canvas.getByText(name).closest('[role="treeitem"]')
  expect(row).not.toBeNull()
  return row as HTMLElement
}

async function chooseRowAction(
  canvasElement: HTMLElement,
  folder: string,
  action: string,
) {
  const row = folderRowElement(within(canvasElement), folder)
  await userEvent.hover(row)
  await userEvent.click(
    within(row).getByRole('button', { name: 'Node actions' }),
  )
  const body = within(canvasElement.ownerDocument.body)
  await userEvent.click(await body.findByRole('menuitem', { name: action }))
}

async function deleteFromMenu(canvasElement: HTMLElement, folder: string) {
  await chooseRowAction(canvasElement, folder, 'Delete')
  const confirm = await within(canvasElement.ownerDocument.body).findByRole(
    'alertdialog',
    { name: `Delete folder ${folder}?` },
  )
  await userEvent.click(within(confirm).getByRole('button', { name: 'Delete' }))
}

/**
 * Renders the "Uncategorized" root together with the top-level folders; nested
 * folders stay hidden until their parent is expanded.
 */
export const Default = meta.story({
  render: () => <TreePanelHost />,
  play: async ({ canvasElement }) => {
    const canvas = await awaitTree(canvasElement)
    await expect(canvas.getByText('Uncategorized')).toBeInTheDocument()
    await expect(canvas.getByText('Products')).toBeInTheDocument()
    await expect(canvas.queryByText('Logos')).not.toBeInTheDocument()
  },
})

/**
 * Clicking a folder reports its row ID; clicking the "Uncategorized" root maps
 * back to `null`.
 */
export const SelectFolder = meta.story({
  render: () => <TreePanelHost />,
  play: async ({ canvasElement }) => {
    selectSpy.mockClear()
    const canvas = await awaitTree(canvasElement)
    await userEvent.click(canvas.getByText('Marketing'))
    await waitFor(() =>
      expect(selectSpy).toHaveBeenLastCalledWith('folder-marketing'),
    )
    await userEvent.click(canvas.getByText('Uncategorized'))
    await waitFor(() => expect(selectSpy).toHaveBeenLastCalledWith(null))
  },
})

/** The search box narrows the tree and reveals a nested match under its parent. */
export const SearchFolders = meta.story({
  render: () => <TreePanelHost />,
  play: async ({ canvasElement }) => {
    const canvas = await awaitTree(canvasElement)
    await userEvent.type(
      canvas.getByRole('combobox', { name: 'Search tree' }),
      'logo',
    )
    await canvas.findByRole('treeitem', { name: 'Logos' })
    await expect(
      canvas.getByRole('treeitem', { name: 'Marketing' }),
    ).toBeInTheDocument()
    await expect(
      canvas.queryByRole('treeitem', { name: 'Products' }),
    ).not.toBeInTheDocument()
  },
})

/**
 * The per-row actions menu starts an inline rename; committing fires the
 * rename mutation. A second rename on the same row must also work
 * (regression: the editing state went stale after the first commit).
 */
export const RenameFolder = meta.story({
  render: () => <TreePanelHost />,
  play: async ({ canvasElement }) => {
    renameSpy.mockClear()
    const canvas = await awaitTree(canvasElement)
    await chooseRowAction(canvasElement, 'Marketing', 'Rename')
    const input = await canvas.findByRole('textbox', {
      name: 'Rename Marketing',
    })
    await userEvent.clear(input)
    await userEvent.type(input, 'Brand{Enter}')
    await waitFor(() =>
      expect(renameSpy).toHaveBeenCalledWith({
        rowId: 'folder-marketing',
        name: 'Brand',
      }),
    )
    await canvas.findByText('Brand')
    await chooseRowAction(canvasElement, 'Brand', 'Rename')
    const secondInput = await canvas.findByRole('textbox', {
      name: 'Rename Brand',
    })
    await userEvent.clear(secondInput)
    await userEvent.type(secondInput, 'Media{Enter}')
    await waitFor(() =>
      expect(renameSpy).toHaveBeenCalledWith({
        rowId: 'folder-marketing',
        name: 'Media',
      }),
    )
  },
})

/**
 * The synthetic "Uncategorized" root has no actions menu and ignores the
 * click-to-rename gesture — there is no folder row to store a name on.
 */
export const RootNotRenamable = meta.story({
  render: () => <TreePanelHost />,
  play: async ({ canvasElement }) => {
    const canvas = await awaitTree(canvasElement)
    const root = folderRowElement(canvas, 'Uncategorized')
    await userEvent.hover(root)
    await expect(
      within(root).queryByRole('button', { name: 'Node actions' }),
    ).not.toBeInTheDocument()
    await userEvent.click(canvas.getByText('Uncategorized'))
    await userEvent.click(canvas.getByText('Uncategorized'))
    await new Promise((resolve) => setTimeout(resolve, 400))
    await expect(canvas.queryByRole('textbox')).not.toBeInTheDocument()
  },
})

/**
 * Deleting from the per-row actions menu fires the delete mutation and
 * removes the row optimistically.
 */
export const DeleteFolder = meta.story({
  render: () => <TreePanelHost />,
  play: async ({ canvasElement }) => {
    deleteSpy.mockClear()
    const canvas = await awaitTree(canvasElement)
    await deleteFromMenu(canvasElement, 'Products')
    await waitFor(() =>
      expect(deleteSpy).toHaveBeenCalledWith({ nodeId: 'folder-products' }),
    )
    await waitFor(() =>
      expect(canvas.queryByText('Products')).not.toBeInTheDocument(),
    )
  },
})

/**
 * Deleting the folder that is currently selected falls back to the
 * "Uncategorized" root — the listing would otherwise keep pointing at a
 * folder that no longer exists.
 */
export const DeleteSelectedFolder = meta.story({
  render: () => <TreePanelHost />,
  play: async ({ canvasElement }) => {
    selectSpy.mockClear()
    deleteSpy.mockClear()
    const canvas = await awaitTree(canvasElement)
    await waitFor(
      () => expect(canvas.getByText('Products')).toBeInTheDocument(),
      { timeout: 10000 },
    )
    await userEvent.click(canvas.getByText('Products'))
    await waitFor(() =>
      expect(selectSpy).toHaveBeenLastCalledWith('folder-products'),
    )
    await deleteFromMenu(canvasElement, 'Products')
    await waitFor(() =>
      expect(canvas.queryByText('Products')).not.toBeInTheDocument(),
    )
    await waitFor(() => expect(selectSpy).toHaveBeenLastCalledWith(null))
  },
})

/**
 * The header trigger opens the create-folder popover; submitting creates a
 * root-level folder (slugified name, appended order index) and the new row
 * appears after the refetch.
 */
export const CreateFolder = meta.story({
  render: () => <TreePanelHost />,
  play: async ({ canvasElement }) => {
    addSpy.mockClear()
    extraRows = []
    const canvas = await awaitTree(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(canvas.getByRole('button', { name: 'Create folder' }))
    const nameInput = await body.findByRole('textbox', { name: /name/iu })
    await userEvent.type(nameInput, 'Campaigns')
    await userEvent.click(body.getByRole('button', { name: 'Create' }))
    await waitFor(() =>
      expect(addSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          parentId: null,
          name: 'Campaigns',
        }),
      ),
    )
    await waitFor(() =>
      expect(canvas.getByText('Campaigns')).toBeInTheDocument(),
    )
  },
})

/**
 * Read-only mode hides folder creation and the per-row management actions.
 */
export const ReadOnly = meta.story({
  render: () => <TreePanelHost readOnly />,
  play: async ({ canvasElement }) => {
    const canvas = await awaitTree(canvasElement)
    await expect(
      canvas.queryByRole('button', { name: 'Create folder' }),
    ).not.toBeInTheDocument()
    await expect(
      canvas.queryByRole('button', { name: 'Node actions' }),
    ).not.toBeInTheDocument()
  },
})

/**
 * While files are uploading the panel dims and stops accepting interaction,
 * so queued files keep their target folder.
 */
export const Dimmed = meta.story({
  render: () => <TreePanelHost dimmed />,
  play: async ({ canvasElement }) => {
    await awaitTree(canvasElement)
    await expect(canvasElement.querySelector('section[inert]')).not.toBeNull()
  },
})

/**
 * A folder another editor creates arrives over the `AssetTreeChanged`
 * subscription and appears in the tree without a refetch. The event is
 * published until it lands, as one arriving during the tree's first refresh
 * is superseded by that refetch.
 */
export const RemoteFolderCreated = meta.story({
  render: () => <TreePanelHost />,
  play: async ({ canvasElement }) => {
    const canvas = await awaitTree(canvasElement)
    const remote = folderRowFixture({
      rowId: 'folder-remote',
      slug: 'remote',
      orderIndex: 'a3',
      name: 'Remote',
    })
    await waitFor(
      () => {
        treeChanges.publish({
          data: {
            assetTreeChanged: {
              __typename: 'AssetTreeChangedPayload',
              event: 'create',
              id: remote.rowId,
              row: remote,
            },
          },
        })
        expect(canvas.getByText('Remote')).toBeInTheDocument()
      },
      { timeout: 5000 },
    )
  },
})

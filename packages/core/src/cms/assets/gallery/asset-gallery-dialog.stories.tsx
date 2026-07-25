import { useState } from 'react'

import { ApolloProvider } from '@apollo/client/react'
import { HttpResponse, delay, http } from 'msw'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import {
  WorkspaceConfigProvider,
  type WorkspaceConfigValue,
} from '#app/workspace-config.jsx'
import { Button } from '#ui/button'
import { Toast, Toaster } from '#ui/toast'

import type { AssetGalleryNodesQuery } from '../../static/__mocks__/msw.js'

import {
  mockAssetGalleryNodesQueryBlocks,
  mockAssetUploadConfigQueryBlocks,
  mockCreateAssetUploadMutationBlocks,
  mockFinalizeAssetUploadMutationBlocks,
  mockUpdateAssetMetadataMutationBlocks,
} from '../../static/__mocks__/msw.js'
import {
  baseGalleryStoryHandlers,
  createGalleryStoryClient,
} from './__fixtures__/gallery-story-mocks.js'
import { AssetGalleryDialog } from './asset-gallery-dialog.js'

type GalleryNodes = NonNullable<
  AssetGalleryNodesQuery['assetGalleryNodes']
>['nodes']

const THUMB_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAFklEQVR4nGP8z8Dwn4EIwESMolGFtFEIAJmMAxE0FO7GAAAAAElFTkSuQmCC'

function imageAsset(rowId: string, filename: string) {
  return {
    __typename: 'ImageAsset' as const,
    rowId,
    state: 'ready' as const,
    classificationStatus: 'completed' as const,
    category: 'image' as const,
    contentType: 'image/jpeg',
    originalFilename: filename,
    sizeBytes: '1048576',
    altText: null,
    tags: ['sunset'],
    customMetadata: {},
    exif: null,
    createdAt: '2026-06-01T10:00:00Z',
    updatedAt: '2026-06-01T10:05:00Z',
    thumbnailUrl: THUMB_DATA_URL,
    previewUrl: THUMB_DATA_URL,
    downloadUrl: `/downloads/${filename}`,
    width: 1600,
    height: 1200,
    thumbhash: '1QcSHQRnh493V4dIh4eXh1h4kJUI',
  }
}

function galleryItem(fields: {
  rowId: string
  parentId?: string | null
  name: string
  assetId: string
  filename: string
}) {
  return {
    __typename: 'AssetNode' as const,
    rowId: fields.rowId,
    parentId: fields.parentId ?? null,
    slug: fields.filename.toLowerCase(),
    name: fields.name,
    orderIndex: 'a0',
    asset: imageAsset(fields.assetId, fields.filename),
  }
}

const rootItems = [
  galleryItem({
    rowId: 'node-sunset',
    name: 'Sunset',
    assetId: 'asset-sunset',
    filename: 'sunset.jpg',
  }),
  galleryItem({
    rowId: 'node-harbor',
    name: 'Harbor',
    assetId: 'asset-harbor',
    filename: 'harbor.jpg',
  }),
]

const marketingItems = [
  galleryItem({
    rowId: 'node-hero',
    parentId: 'folder-marketing',
    name: 'Hero banner',
    assetId: 'asset-hero',
    filename: 'hero.jpg',
  }),
]

const folders = [
  {
    __typename: 'AssetFolder' as const,
    rowId: 'folder-marketing',
    parentId: null,
    slug: 'marketing',
    slugPath: 'marketing',
    orderIndex: 'a0',
    sortPath: 'a0',
    name: 'Marketing',
    nodeType: 'folder' as const,
  },
]

const gallerySpy = fn()
const finalizeSpy = fn()

let uploadFinalized = false
let uploadClassified = true
let uploadDelayMs = 0

const uploadedItem = galleryItem({
  rowId: 'node-photo',
  name: 'photo.png',
  assetId: 'asset-photo',
  filename: 'photo.png',
})

function listedRootItems() {
  if (!uploadFinalized) return rootItems
  const classificationStatus: 'completed' | 'pending' = uploadClassified
    ? 'completed'
    : 'pending'
  return [
    ...rootItems,
    {
      ...uploadedItem,
      asset: { ...uploadedItem.asset, classificationStatus },
    },
  ]
}

const handlers = [
  ...baseGalleryStoryHandlers(folders),
  mockAssetGalleryNodesQueryBlocks(({ variables }) => {
    gallerySpy(variables)
    const listed = listedRootItems()
    const nodes = (
      variables.search
        ? [...listed, ...marketingItems]
        : variables.folderId === 'folder-marketing'
          ? marketingItems
          : listed
    ) as GalleryNodes
    return HttpResponse.json({
      data: {
        assetGalleryNodes: {
          __typename: 'AssetTreeConnection' as const,
          nodes,
          pageInfo: {
            __typename: 'PageInfo' as const,
            hasNextPage: false,
            endCursor: null,
          },
          totalCount: nodes.length,
        },
      },
    })
  }),
  mockUpdateAssetMetadataMutationBlocks(({ variables }) =>
    HttpResponse.json({
      data: {
        updateAssetMetadata: {
          __typename: 'UpdateAssetMetadataPayload' as const,
          result: {
            ...imageAsset('asset-sunset', 'sunset.jpg'),
            altText:
              typeof variables.altText === 'string' ? variables.altText : null,
          },
        },
      },
    }),
  ),
  mockAssetUploadConfigQueryBlocks(() =>
    HttpResponse.json({
      data: {
        assetUploadConfig: {
          __typename: 'AssetUploadConfig' as const,
          acceptedMimeTypes: ['image/jpeg', 'image/png'],
          maxBytesImage: String(50 * 1024 * 1024),
          maxBytesVideo: String(2 * 1024 * 1024 * 1024),
          maxBytesOther: String(100 * 1024 * 1024),
          maxBytesSvg: String(2 * 1024 * 1024),
        },
      },
    }),
  ),
  mockCreateAssetUploadMutationBlocks(({ variables }) =>
    HttpResponse.json({
      data: {
        createAssetUpload: {
          __typename: 'CreateAssetUploadPayload' as const,
          asset: {
            __typename: 'ImageAsset' as const,
            rowId: 'asset-photo',
            state: 'pending' as const,
            contentType: variables.input.contentType,
            originalFilename: variables.input.filename,
          },
          method: 'PUT',
          url: new URL('/mock-upload/asset-photo', window.location.origin).href,
          headers: { 'content-type': variables.input.contentType },
          expiresAt: '2026-01-01T00:00:00Z',
        },
      },
    }),
  ),
  mockFinalizeAssetUploadMutationBlocks(({ variables }) => {
    finalizeSpy(variables)
    uploadFinalized = true
    return HttpResponse.json({
      data: {
        finalizeAssetUpload: {
          __typename: 'FinalizeAssetUploadPayload' as const,
          asset: {
            __typename: 'ImageAsset' as const,
            rowId: 'asset-photo',
            state: 'processing' as const,
            contentType: 'image/png',
            originalFilename: 'photo.png',
          },
        },
      },
    })
  }),
  http.put('/mock-upload/*', async () => {
    if (uploadDelayMs > 0) await delay(uploadDelayMs)
    return HttpResponse.text('', {
      status: 200,
      headers: { ETag: '"etag-photo"' },
    })
  }),
]

const storyClient = createGalleryStoryClient()

const workspaceConfig: WorkspaceConfigValue = {
  schemaRegistry: {},
  componentRegistry: {},
}

function DialogHost() {
  const [open, setOpen] = useState(true)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open gallery</Button>
      <AssetGalleryDialog
        open={open}
        onOpenChange={setOpen}
        subscribeToChanges={false}
      />
    </>
  )
}

/**
 * The full asset gallery dialog over mocked data: folder tree, searchable and
 * sortable asset table, nested upload and edit dialogs.
 */
const meta = preview.meta({
  title: 'CMS/Assets/AssetGalleryDialog',
  component: AssetGalleryDialog,
  beforeEach({ msw }) {
    msw.use(...handlers)
  },
  decorators: [
    (Story) => (
      <ApolloProvider client={storyClient}>
        <WorkspaceConfigProvider value={workspaceConfig}>
          <Toast.Provider>
            <Story />
            <Toaster />
          </Toast.Provider>
        </WorkspaceConfigProvider>
      </ApolloProvider>
    ),
  ],
})

async function awaitGallery(canvasElement: HTMLElement) {
  const body = within(canvasElement.ownerDocument.body)
  await waitFor(() => expect(body.getByText('Sunset')).toBeInTheDocument(), {
    timeout: 10_000,
  })
  return body
}

/**
 * Clicks a folder in the tree and verifies the selection took effect,
 * re-clicking a freshly queried node if not: the tree re-renders while its
 * queries settle, and a click landing on a node detached by that churn is
 * silently swallowed.
 */
async function selectFolder(body: ReturnType<typeof within>, name: string) {
  await waitFor(async () => {
    const item = body.getByText(name).closest('[role="treeitem"]')
    expect(item).not.toBeNull()
    if (item!.getAttribute('aria-selected') !== 'true') {
      await userEvent.click(item!)
    }
    await expect(
      body.getByText(name).closest('[role="treeitem"]'),
    ).toHaveAttribute('aria-selected', 'true')
  })
}

/**
 * Selecting a folder re-queries the listing scoped to it; selecting
 * "Uncategorized" returns to the root listing.
 */
export const BrowseFolders = meta.story({
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    gallerySpy.mockClear()
    const body = await awaitGallery(canvasElement)

    await selectFolder(body, 'Marketing')
    await waitFor(() =>
      expect(gallerySpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ folderId: 'folder-marketing', search: null }),
      ),
    )
    await waitFor(() =>
      expect(body.getByText('Hero banner')).toBeInTheDocument(),
    )

    await selectFolder(body, 'Uncategorized')
    await waitFor(() => expect(body.getByText('Sunset')).toBeInTheDocument())
  },
})

/**
 * Typing a search term switches to a flat global listing while the folder
 * tree stays interactive, so results can still be dragged into folders.
 * Clearing restores the folder view; selecting a folder clears the term and
 * navigates to that folder.
 */
export const Search = meta.story({
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    gallerySpy.mockClear()
    const body = await awaitGallery(canvasElement)

    const search = body.getByRole('textbox', {
      name: 'Search assets by name, alt text or tags',
    })
    await userEvent.type(search, 'hero')
    await waitFor(() =>
      expect(gallerySpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'hero', folderId: null }),
      ),
    )
    await waitFor(() =>
      expect(body.getByText('Hero banner')).toBeInTheDocument(),
    )
    await expect(
      canvasElement.ownerDocument.querySelector('section[inert]'),
    ).toBeNull()

    await userEvent.click(body.getByRole('button', { name: 'Clear' }))
    await waitFor(() =>
      expect(gallerySpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: null }),
      ),
    )
    await expect(
      body.getByRole('textbox', {
        name: 'Search assets by name, alt text or tags',
      }),
    ).toHaveValue('')

    const searchAgain = body.getByRole('textbox', {
      name: 'Search assets by name, alt text or tags',
    })
    await userEvent.click(searchAgain)
    await waitFor(() => expect(searchAgain).toHaveFocus())
    await userEvent.type(searchAgain, 'sun')
    await waitFor(() => expect(searchAgain).toHaveValue('sun'))
    await waitFor(() =>
      expect(gallerySpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'sun' }),
      ),
    )
    await selectFolder(body, 'Marketing')
    await waitFor(() =>
      expect(gallerySpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ folderId: 'folder-marketing', search: null }),
      ),
    )
    await waitFor(() =>
      expect(
        body.getByRole('textbox', {
          name: 'Search assets by name, alt text or tags',
        }),
      ).toHaveValue(''),
    )
  },
})

/**
 * Header clicks re-query with the mapped server-side sort; a third click
 * clears the column sort and falls back to the natural tree order.
 */
export const SortFromHeaders = meta.story({
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    gallerySpy.mockClear()
    const body = await awaitGallery(canvasElement)

    const nameHeader = body.getByRole('button', { name: 'Name' })
    await userEvent.click(nameHeader)
    await waitFor(() =>
      expect(gallerySpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ sort: 'name', desc: false }),
      ),
    )

    await userEvent.click(nameHeader)
    await waitFor(() =>
      expect(gallerySpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ sort: 'name', desc: true }),
      ),
    )

    await userEvent.click(nameHeader)
    await waitFor(() =>
      expect(gallerySpy).toHaveBeenLastCalledWith(
        expect.objectContaining({ sort: 'natural', desc: false }),
      ),
    )
  },
})

/**
 * A row's edit action opens the nested metadata dialog.
 */
export const NestedDialogs = meta.story({
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    const body = await awaitGallery(canvasElement)

    await userEvent.click(
      body.getAllByRole('button', { name: 'Edit asset' })[0]!,
    )
    await waitFor(() =>
      expect(body.getByText('Edit asset')).toBeInTheDocument(),
    )
  },
})

async function awaitFileInput(canvasElement: HTMLElement) {
  return waitFor(() => {
    const input =
      canvasElement.ownerDocument.querySelector<HTMLInputElement>(
        'input[type="file"]',
      )
    expect(input).not.toBeNull()
    return input!
  })
}

/**
 * Picking a file uploads it in place: an upload row appears in the grid,
 * finalizes against the backend and settles at "Processing" (no websocket in
 * stories); once the listing returns the finished asset, the upload row is
 * replaced by the real one — and stays gone when the asset later leaves the
 * listing again (e.g. after being moved to another folder).
 */
export const UploadFlow = meta.story({
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    uploadFinalized = false
    finalizeSpy.mockClear()
    const body = await awaitGallery(canvasElement)
    const input = await awaitFileInput(canvasElement)

    await userEvent.upload(
      input,
      new File(['png-bytes'], 'photo.png', { type: 'image/png' }),
    )
    await waitFor(() => expect(body.getByText('photo.png')).toBeInTheDocument())
    await waitFor(() =>
      expect(finalizeSpy).toHaveBeenCalledWith({ assetId: 'asset-photo' }),
    )
    await waitFor(() =>
      expect(body.getByText('Processing')).toBeInTheDocument(),
    )

    await selectFolder(body, 'Marketing')
    await waitFor(() =>
      expect(body.getByText('Hero banner')).toBeInTheDocument(),
    )
    await selectFolder(body, 'Uncategorized')
    await waitFor(() => {
      expect(body.getAllByText('photo.png')).toHaveLength(1)
      expect(body.queryByText('Processing')).not.toBeInTheDocument()
    })

    uploadFinalized = false
    await selectFolder(body, 'Marketing')
    await waitFor(() =>
      expect(body.getByText('Hero banner')).toBeInTheDocument(),
    )
    await selectFolder(body, 'Uncategorized')
    await waitFor(() => {
      expect(body.getByText('Sunset')).toBeInTheDocument()
      expect(body.queryByText('photo.png')).not.toBeInTheDocument()
    })
  },
})

/**
 * While a file is actively uploading the folder panel is inert, so queued
 * files keep their target folder; once the upload settles into processing
 * the tree becomes interactive again.
 */
export const UploadDimsTree = meta.story({
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    uploadFinalized = false
    uploadDelayMs = 400
    try {
      const body = await awaitGallery(canvasElement)
      const input = await awaitFileInput(canvasElement)

      await expect(
        canvasElement.ownerDocument.querySelector('section[inert]'),
      ).toBeNull()

      await userEvent.upload(
        input,
        new File(['png-bytes'], 'photo.png', { type: 'image/png' }),
      )
      await waitFor(() =>
        expect(
          canvasElement.ownerDocument.querySelector('section[inert]'),
        ).not.toBeNull(),
      )

      await waitFor(() =>
        expect(body.getByText('Processing')).toBeInTheDocument(),
      )
      await expect(
        canvasElement.ownerDocument.querySelector('section[inert]'),
      ).toBeNull()
    } finally {
      uploadDelayMs = 0
    }
  },
})

/**
 * The upload row keeps representing the asset until the whole pipeline is
 * done: while the listing reports the classification as pending the row shows
 * "Analyzing" and the listed duplicate stays hidden; once classification
 * completes, the row swaps for the real listing entry.
 */
export const WaitsForClassification = meta.story({
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    uploadFinalized = false
    uploadClassified = false
    finalizeSpy.mockClear()
    try {
      const body = await awaitGallery(canvasElement)
      const input = await awaitFileInput(canvasElement)

      await userEvent.upload(
        input,
        new File(['png-bytes'], 'photo.png', { type: 'image/png' }),
      )
      await waitFor(() =>
        expect(finalizeSpy).toHaveBeenCalledWith({ assetId: 'asset-photo' }),
      )

      await selectFolder(body, 'Marketing')
      await waitFor(() =>
        expect(body.getByText('Hero banner')).toBeInTheDocument(),
      )
      await selectFolder(body, 'Uncategorized')
      await waitFor(() =>
        expect(body.getByText('Analyzing')).toBeInTheDocument(),
      )
      expect(body.getAllByText('photo.png')).toHaveLength(1)

      uploadClassified = true
      await selectFolder(body, 'Marketing')
      await waitFor(() =>
        expect(body.getByText('Hero banner')).toBeInTheDocument(),
      )
      await selectFolder(body, 'Uncategorized')
      await waitFor(() =>
        expect(body.queryByText('Analyzing')).not.toBeInTheDocument(),
      )
      await waitFor(() =>
        expect(body.getAllByText('photo.png')).toHaveLength(1),
      )
    } finally {
      uploadFinalized = false
      uploadClassified = true
    }
  },
})

/**
 * A refetch that already lists the uploading asset mid-flight (its tree node
 * exists server-side from upload start) must not swap out the upload row or
 * cancel the transfer: the progress row stays until the upload completes and
 * the finalize call still happens.
 */
export const ListedMidUploadKeepsTransfer = meta.story({
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    uploadFinalized = true
    uploadDelayMs = 400
    finalizeSpy.mockClear()
    try {
      const body = await awaitGallery(canvasElement)
      const input = await awaitFileInput(canvasElement)

      await userEvent.upload(
        input,
        new File(['png-bytes'], 'photo.png', { type: 'image/png' }),
      )
      await waitFor(() =>
        expect(body.getByRole('progressbar')).toBeInTheDocument(),
      )
      await waitFor(() =>
        expect(finalizeSpy).toHaveBeenCalledWith({ assetId: 'asset-photo' }),
      )
      await waitFor(() =>
        expect(body.getAllByText('photo.png')).toHaveLength(1),
      )
    } finally {
      uploadFinalized = false
      uploadDelayMs = 0
    }
  },
})

/**
 * Files outside the accepted types never enter the grid; the restriction
 * surfaces as a toast.
 */
export const RejectsForbiddenType = meta.story({
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    const body = await awaitGallery(canvasElement)
    const input = await awaitFileInput(canvasElement)

    await userEvent.upload(
      input,
      new File(['zip-bytes'], 'archive.zip', { type: 'application/zip' }),
      { applyAccept: false },
    )
    await waitFor(() =>
      expect(
        body.getByText('This file type is not accepted.'),
      ).toBeInTheDocument(),
    )
    await expect(body.queryByText('archive.zip')).not.toBeInTheDocument()
  },
})

const pickerConfirmSpy = fn()

function PickerHost({
  mode = 'multi',
  maxSelectable,
  disabledAssetIds,
}: {
  mode?: 'single' | 'multi'
  maxSelectable?: number
  disabledAssetIds?: string[]
}) {
  const [open, setOpen] = useState(true)
  return (
    <AssetGalleryDialog
      open={open}
      onOpenChange={setOpen}
      subscribeToChanges={false}
      picker={{
        mode,
        maxSelectable,
        disabledAssetIds,
        onConfirm: pickerConfirmSpy,
      }}
    />
  )
}

function rowCheckbox(body: ReturnType<typeof within>, name: string) {
  const row = body.getByText(name).closest('tr')
  if (!row) throw new Error(`row for ${name} not found`)
  return within(row).getByRole('checkbox', { name: 'Select row' })
}

/**
 * In multi-picker mode the footer shows the selection against the cap and
 * rows beyond the cap become non-selectable until something is unchecked.
 */
export const MultiPickerCap = meta.story({
  render: () => <PickerHost maxSelectable={1} />,
  play: async ({ canvasElement }) => {
    pickerConfirmSpy.mockClear()
    const body = await awaitGallery(canvasElement)

    const sunset = rowCheckbox(body, 'Sunset')
    const harbor = rowCheckbox(body, 'Harbor')
    expect(body.getByText('0 of 1 selected')).toBeInTheDocument()
    expect(
      body.queryByRole('checkbox', { name: 'Select all rows' }),
    ).not.toBeInTheDocument()

    await userEvent.click(sunset)
    await waitFor(() =>
      expect(body.getByText('1 of 1 selected')).toBeInTheDocument(),
    )
    await waitFor(() => expect(harbor).toHaveAttribute('aria-disabled', 'true'))

    await userEvent.click(sunset)
    await waitFor(() =>
      expect(harbor).not.toHaveAttribute('aria-disabled', 'true'),
    )

    await userEvent.click(sunset)
    await userEvent.click(body.getByRole('button', { name: 'Add 1 asset' }))
    await waitFor(() => {
      expect(pickerConfirmSpy).toHaveBeenCalledWith([
        expect.objectContaining({ rowId: 'node-sunset' }),
      ])
    })
  },
})

/**
 * In single mode the currently picked asset is disabled, so "change" can only
 * resolve to a different asset; clicking any other row confirms immediately.
 */
export const SinglePickerDisabledCurrent = meta.story({
  render: () => (
    <PickerHost mode="single" disabledAssetIds={['asset-sunset']} />
  ),
  play: async ({ canvasElement }) => {
    pickerConfirmSpy.mockClear()
    const body = await awaitGallery(canvasElement)

    const sunsetRow = body.getByText('Sunset').closest('tr')
    expect(sunsetRow).toHaveAttribute('aria-disabled', 'true')

    await userEvent.click(body.getByText('Sunset'))
    expect(pickerConfirmSpy).not.toHaveBeenCalled()

    await userEvent.click(body.getByText('Harbor'))
    await waitFor(() => {
      expect(pickerConfirmSpy).toHaveBeenCalledWith([
        expect.objectContaining({ rowId: 'node-harbor' }),
      ])
    })
  },
})

/**
 * Assets already picked in the field arrive as `disabledAssetIds` and render
 * non-selectable, so remaining capacity always maps to genuinely new assets.
 */
export const MultiPickerDisabledPicked = meta.story({
  render: () => (
    <PickerHost maxSelectable={2} disabledAssetIds={['asset-harbor']} />
  ),
  play: async ({ canvasElement }) => {
    pickerConfirmSpy.mockClear()
    const body = await awaitGallery(canvasElement)

    expect(rowCheckbox(body, 'Harbor')).toHaveAttribute('aria-disabled', 'true')
    const sunset = rowCheckbox(body, 'Sunset')
    expect(sunset).not.toHaveAttribute('aria-disabled', 'true')

    await userEvent.click(sunset)
    await waitFor(() =>
      expect(body.getByText('1 of 2 selected')).toBeInTheDocument(),
    )
  },
})

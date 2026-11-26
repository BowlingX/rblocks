import { useState } from 'react'

import { HttpResponse, http } from 'msw/http'
import { delay } from 'msw/utils/delay'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import type { WorkspaceConfigValue } from '#app/workspace-config.jsx'
import type { AssetKind } from '#cms/assets'
import type { AssetFolderNodesQuery } from '#cms/static/__mocks__/msw.js'

import preview from '#.storybook/preview'
import {
  ADMIN_SESSION,
  sessionHandler,
  withAuthClient,
} from '#app/auth/__fixtures__/auth-story-mocks.jsx'
import { nodeUsagesHandler } from '#cms/references/references.story-fixtures.jsx'
import {
  mockCreateAssetUploadMutationBlocks,
  mockFinalizeAssetUploadMutationBlocks,
  mockLiveAssetIdsQueryBlocks,
  mockUpdateAssetMetadataMutationBlocks,
} from '#cms/static/__mocks__/msw.js'
import { Button } from '#ui/button'

import {
  deleteAssetNodeHandler,
  folderSubtreeHandler,
  galleryNodeHandlers,
  SAMPLE_THUMBHASH,
  uploadConfigHandler,
} from './__fixtures__/gallery-story-mocks.js'
import { GalleryStoryProviders } from './__fixtures__/gallery-story-providers.jsx'
import { AssetGalleryDialog } from './asset-gallery-dialog.js'

type GalleryNodes = NonNullable<
  AssetFolderNodesQuery['assetFolderNodes']
>['nodes']

const THUMB_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAFklEQVR4nGP8z8Dwn4EIwESMolGFtFEIAJmMAxE0FO7GAAAAAElFTkSuQmCC'

function imageAsset(rowId: string, filename: string) {
  return {
    __typename: 'ImageAsset' as const,
    rowId,
    state: 'ready' as const,
    classificationStatus: 'completed' as const,
    revision: 1,
    category: 'image' as const,
    contentType: 'image/jpeg',
    originalFilename: filename,
    sizeBytes: '1048576',
    altText: null,
    tags: ['sunset'],
    customMetadata: {},
    caption: null,
    watermark: false,
    watermarkPosition: null,
    exif: null,
    createdAt: '2026-06-01T10:00:00Z',
    updatedAt: '2026-06-01T10:05:00Z',
    thumbnailUrl: THUMB_DATA_URL,
    previewUrl: THUMB_DATA_URL,
    downloadUrl: `/downloads/${filename}`,
    width: 1600,
    height: 1200,
    thumbhash: SAMPLE_THUMBHASH,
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
const trashedNodeIds = new Set<string>()

const uploadedItem = galleryItem({
  rowId: 'node-photo',
  name: 'photo.png',
  assetId: 'asset-photo',
  filename: 'photo.png',
})

const isTrashedAsset = (assetId: string) =>
  trashedNodeIds.has(assetId.replace('asset-', 'node-'))

function listedRootItems() {
  const listed = rootItems.filter((item) => !trashedNodeIds.has(item.rowId))
  if (!uploadFinalized) return listed
  const classificationStatus: 'completed' | 'pending' = uploadClassified
    ? 'completed'
    : 'pending'
  return [
    ...listed,
    {
      ...uploadedItem,
      asset: { ...uploadedItem.asset, classificationStatus },
    },
  ]
}

const handlers = [
  folderSubtreeHandler(folders),
  ...galleryNodeHandlers({
    folder: (variables) => {
      gallerySpy({ mode: 'folder', ...variables })
      return (
        variables.folderId === 'folder-marketing'
          ? marketingItems
          : listedRootItems()
      ) as GalleryNodes
    },
    search: (variables) => {
      gallerySpy({ mode: 'search', ...variables })
      return [...listedRootItems(), ...marketingItems] as GalleryNodes
    },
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
  nodeUsagesHandler([]),
  deleteAssetNodeHandler(({ nodeId }) => trashedNodeIds.add(nodeId)),
  mockLiveAssetIdsQueryBlocks(({ variables }) =>
    HttpResponse.json({
      data: {
        assetPreviews: [variables.ids]
          .flat()
          .filter((id) => !isTrashedAsset(id))
          .map((rowId) => ({ __typename: 'ImageAsset' as const, rowId })),
      },
    }),
  ),
  uploadConfigHandler(),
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
    uploadFinalized = false
    uploadClassified = true
    uploadDelayMs = 0
    trashedNodeIds.clear()
  },
  decorators: [
    (Story) => (
      <GalleryStoryProviders workspaceConfig={workspaceConfig}>
        <Story />
      </GalleryStoryProviders>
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
 * Clicks a folder and verifies the selection took, re-clicking if not: the
 * tree re-renders while queries settle, so a click can hit a detached node.
 */
const expectGalleryQuery = (query: Record<string, unknown>) =>
  waitFor(() =>
    expect(gallerySpy).toHaveBeenLastCalledWith(expect.objectContaining(query)),
  )

const searchBox = (body: ReturnType<typeof within>) =>
  body.getByRole('textbox', {
    name: 'Search assets by name, alt text or tags',
  })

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
  parameters: { a11y: { test: 'todo' } },
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    gallerySpy.mockClear()
    const body = await awaitGallery(canvasElement)

    await selectFolder(body, 'Marketing')
    await expectGalleryQuery({ mode: 'folder', folderId: 'folder-marketing' })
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
  parameters: { a11y: { test: 'todo' } },
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    gallerySpy.mockClear()
    const body = await awaitGallery(canvasElement)

    const search = searchBox(body)
    await userEvent.type(search, 'hero')
    await expectGalleryQuery({ mode: 'search', search: 'hero' })
    await waitFor(() =>
      expect(body.getByText('Hero banner')).toBeInTheDocument(),
    )
    await expect(
      canvasElement.ownerDocument.querySelector('section[inert]'),
    ).toBeNull()

    await userEvent.click(body.getByRole('button', { name: 'Clear' }))
    await expectGalleryQuery({ mode: 'folder' })
    await expect(searchBox(body)).toHaveValue('')

    const searchAgain = searchBox(body)
    await userEvent.click(searchAgain)
    await waitFor(() => expect(searchAgain).toHaveFocus())
    await userEvent.type(searchAgain, 'sun')
    await waitFor(() => expect(searchAgain).toHaveValue('sun'))
    await expectGalleryQuery({ mode: 'search', search: 'sun' })
    await selectFolder(body, 'Marketing')
    await expectGalleryQuery({ mode: 'folder', folderId: 'folder-marketing' })
    await waitFor(() => expect(searchBox(body)).toHaveValue(''))
  },
})

/**
 * Header clicks re-query with the mapped server-side sort; a third click
 * clears the column sort and falls back to the natural tree order.
 */
export const SortFromHeaders = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    gallerySpy.mockClear()
    const body = await awaitGallery(canvasElement)

    const nameHeader = body.getByRole('button', { name: 'Name' })
    await userEvent.click(nameHeader)
    await expectGalleryQuery({ sort: 'name', desc: false })

    await userEvent.click(nameHeader)
    await expectGalleryQuery({ sort: 'name', desc: true })

    await userEvent.click(nameHeader)
    await expectGalleryQuery({ sort: 'natural', desc: false })
  },
})

function gridRow(body: ReturnType<typeof within>, name: string) {
  const row = body.getByText(name).closest('tr')
  if (!row) throw new Error(`row for ${name} not found`)
  return within(row)
}

async function chooseRowAction(
  body: ReturnType<typeof within>,
  rowName: string,
  action: string,
) {
  const actions = gridRow(body, rowName).getByRole('button', {
    name: 'Actions',
  })
  await userEvent.click(actions)
  await userEvent.click(await body.findByRole('menuitem', { name: action }))
}

/**
 * A row's edit action opens the nested metadata dialog.
 */
export const NestedDialogs = meta.story({
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    const body = await awaitGallery(canvasElement)

    await chooseRowAction(body, 'Sunset', 'Edit')
    await body.findByRole('dialog', { name: 'Edit asset' })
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

const photoFile = () =>
  new File(['png-bytes'], 'photo.png', { type: 'image/png' })

async function uploadPhoto(canvasElement: HTMLElement) {
  const body = await awaitGallery(canvasElement)
  await userEvent.upload(await awaitFileInput(canvasElement), photoFile())
  return body
}

async function expectRejected(canvasElement: HTMLElement, file: File) {
  const body = within(canvasElement.ownerDocument.body)
  await userEvent.upload(await awaitFileInput(canvasElement), file, {
    applyAccept: false,
  })
  await waitFor(() =>
    expect(
      body.getByText('This file type is not accepted.'),
    ).toBeInTheDocument(),
  )
  return body
}

/** Leaves the root folder and returns, which re-queries its listing. */
async function relistRoot(body: ReturnType<typeof within>) {
  await selectFolder(body, 'Marketing')
  await waitFor(() => expect(body.getByText('Hero banner')).toBeInTheDocument())
  await selectFolder(body, 'Uncategorized')
}

/**
 * Picking a file uploads it in place: a row appears, finalizes, and settles
 * at "Processing" (no websocket in stories). Once the listing returns the
 * finished asset, the upload row is replaced by the real one — and stays
 * replaced even if the asset briefly leaves the listing again.
 */
export const UploadFlow = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    finalizeSpy.mockClear()
    const body = await uploadPhoto(canvasElement)
    await waitFor(() => expect(body.getByText('photo.png')).toBeInTheDocument())
    await waitFor(() =>
      expect(finalizeSpy).toHaveBeenCalledWith({ assetId: 'asset-photo' }),
    )
    await waitFor(() =>
      expect(body.getByText('Processing')).toBeInTheDocument(),
    )

    await relistRoot(body)
    await waitFor(() => {
      expect(body.getAllByText('photo.png')).toHaveLength(1)
      expect(body.queryByText('Processing')).not.toBeInTheDocument()
    })

    uploadFinalized = false
    await relistRoot(body)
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
  parameters: { a11y: { test: 'todo' } },
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    uploadDelayMs = 400
    const body = await awaitGallery(canvasElement)
    const input = await awaitFileInput(canvasElement)

    await expect(
      canvasElement.ownerDocument.querySelector('section[inert]'),
    ).toBeNull()

    await userEvent.upload(input, photoFile())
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
  },
})

/**
 * The upload row represents the asset until classification completes: while
 * pending it shows "Analyzing" and the listed duplicate stays hidden; once
 * classified, it swaps for the real listing entry.
 */
export const WaitsForClassification = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    uploadClassified = false
    finalizeSpy.mockClear()
    const body = await uploadPhoto(canvasElement)
    await waitFor(() =>
      expect(finalizeSpy).toHaveBeenCalledWith({ assetId: 'asset-photo' }),
    )

    await relistRoot(body)
    await waitFor(() => expect(body.getByText('Analyzing')).toBeInTheDocument())
    expect(body.getAllByText('photo.png')).toHaveLength(1)

    uploadClassified = true
    await relistRoot(body)
    await waitFor(() =>
      expect(body.queryByText('Analyzing')).not.toBeInTheDocument(),
    )
    await waitFor(() => expect(body.getAllByText('photo.png')).toHaveLength(1))
  },
})

/**
 * A refetch that already lists the uploading asset mid-flight must not swap
 * out the upload row or cancel the transfer: it stays until the upload
 * completes and finalize still happens.
 */
export const ListedMidUploadKeepsTransfer = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    uploadFinalized = true
    uploadDelayMs = 400
    finalizeSpy.mockClear()
    const body = await uploadPhoto(canvasElement)
    await waitFor(() =>
      expect(body.getByRole('progressbar')).toBeInTheDocument(),
    )
    await waitFor(() =>
      expect(finalizeSpy).toHaveBeenCalledWith({ assetId: 'asset-photo' }),
    )
    await waitFor(() => expect(body.getAllByText('photo.png')).toHaveLength(1))
  },
})

/**
 * Files outside the accepted types never enter the grid; the restriction
 * surfaces as a toast.
 */
export const RejectsForbiddenType = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    await awaitGallery(canvasElement)
    const body = await expectRejected(
      canvasElement,
      new File(['zip-bytes'], 'archive.zip', { type: 'application/zip' }),
    )
    await expect(body.queryByText('archive.zip')).not.toBeInTheDocument()
  },
})

const pickerConfirmSpy = fn()

function PickerHost({
  mode = 'multi',
  maxSelectable,
  disabledAssetIds,
  accept,
}: {
  mode?: 'single' | 'multi'
  maxSelectable?: number
  disabledAssetIds?: string[]
  accept?: AssetKind[]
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
        accept,
        onConfirm: pickerConfirmSpy,
      }}
    />
  )
}

const rowCheckbox = (body: ReturnType<typeof within>, name: string) =>
  gridRow(body, name).getByRole('checkbox', { name: 'Select row' })

/**
 * In multi-picker mode the footer shows the selection against the cap and
 * rows beyond the cap become non-selectable until something is unchecked.
 */
export const MultiPickerCap = meta.story({
  parameters: { a11y: { test: 'todo' } },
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
  parameters: { a11y: { test: 'todo' } },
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
  parameters: { a11y: { test: 'todo' } },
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

/** Uploads into the open picker and relists the folder until the listed asset has replaced the upload row. */
async function uploadInPicker(canvasElement: HTMLElement) {
  finalizeSpy.mockClear()
  pickerConfirmSpy.mockClear()
  const body = await uploadPhoto(canvasElement)
  await waitFor(() => expect(finalizeSpy).toHaveBeenCalledOnce())
  await relistRoot(body)
  await waitFor(() =>
    expect(
      gridRow(body, 'photo.png').getByRole('button', { name: 'Actions' }),
    ).toBeInTheDocument(),
  )
  return body
}

/** A single picker lists an uploaded file and leaves the choice to a click, so the file can be edited first. */
export const PickerUploadWaitsForPick = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: () => <PickerHost mode="single" />,
  play: async ({ canvasElement }) => {
    const body = await uploadInPicker(canvasElement)
    expect(pickerConfirmSpy).not.toHaveBeenCalled()

    await userEvent.click(body.getByText('photo.png'))
    await waitFor(() =>
      expect(pickerConfirmSpy).toHaveBeenCalledWith([
        expect.objectContaining({ rowId: 'node-photo' }),
      ]),
    )
  },
})

/** A picker manages assets like the library; the row menu acts without picking the row. */
export const PickerEditsFromMenu = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: () => <PickerHost mode="single" />,
  play: async ({ canvasElement }) => {
    pickerConfirmSpy.mockClear()
    const body = await awaitGallery(canvasElement)
    expect(body.getByRole('button', { name: 'Trash' })).toBeInTheDocument()

    await chooseRowAction(body, 'Sunset', 'Edit')
    await body.findByRole('dialog', { name: 'Edit asset' })
    expect(pickerConfirmSpy).not.toHaveBeenCalled()
  },
})

/** Deleting a ticked asset from the picker unticks it. */
export const PickerDeleteUnticks = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: () => <PickerHost />,
  play: async ({ canvasElement }) => {
    const body = await awaitGallery(canvasElement)
    await userEvent.click(rowCheckbox(body, 'Sunset'))
    await userEvent.click(rowCheckbox(body, 'Harbor'))
    await waitFor(() =>
      expect(body.getByText('2 assets selected')).toBeInTheDocument(),
    )

    await chooseRowAction(body, 'Sunset', 'Delete')
    const confirm = await body.findByRole('alertdialog')
    await userEvent.click(
      await within(confirm).findByRole('button', { name: 'Delete' }),
    )

    await waitFor(() =>
      expect(body.getByText('1 asset selected')).toBeInTheDocument(),
    )
    expect(body.queryByText('Sunset')).toBeNull()
    expect(rowCheckbox(body, 'Harbor')).toBeChecked()
  },
})

/** A multi picker ticks the uploaded file. */
export const PickerUploadTicksMulti = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: () => <PickerHost maxSelectable={2} />,
  play: async ({ canvasElement }) => {
    const body = await uploadInPicker(canvasElement)
    await waitFor(() =>
      expect(body.getByText('1 of 2 selected')).toBeInTheDocument(),
    )
    await waitFor(() => expect(rowCheckbox(body, 'photo.png')).toBeChecked())
  },
})

/** A picker refuses uploads of kinds it cannot pick. */
export const PickerRejectsOtherKind = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: () => <PickerHost mode="single" accept={['video']} />,
  play: async ({ canvasElement }) => {
    await expectRejected(canvasElement, photoFile())
  },
})

/** Without `asset_write` the gallery only browses: no upload, no new folders, no row actions. */
export const FollowsWritePermission = meta.story({
  parameters: { a11y: { test: 'todo' } },
  decorators: [withAuthClient],
  beforeEach({ msw }) {
    msw.use(sessionHandler({ ...ADMIN_SESSION, permissions: ['asset_read'] }))
  },
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    const body = await awaitGallery(canvasElement)
    expect(body.queryByRole('button', { name: 'Upload' })).toBeNull()
    expect(body.queryByRole('button', { name: 'Create folder' })).toBeNull()
    expect(body.queryByRole('button', { name: 'Actions' })).toBeNull()
  },
})

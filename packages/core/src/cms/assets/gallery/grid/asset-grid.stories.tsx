import { type ReactNode, useCallback, useState } from 'react'

import {
  expect,
  fireEvent,
  fn,
  userEvent,
  waitFor,
  within,
} from 'storybook/test'

import type {
  AssetGalleryAssetFragment as AssetGalleryAssetData,
  AssetGalleryItemFragment as AssetGalleryItemData,
} from '#gql/graphql.js'

import preview from '#.storybook/preview'
import { makeFragmentData } from '#gql'

import type { AssetGallerySortState } from '../gallery-state.js'
import type { GalleryUploadRow } from '../gallery-upload-row.js'

import { SAMPLE_THUMBHASH } from '../__fixtures__/gallery-story-mocks.js'
import { DEFAULT_GALLERY_SORT } from '../gallery-state.js'
import { AssetGalleryAssetFragment } from '../operations.js'
import { AssetGrid } from './asset-grid.js'

const TINY_IMAGE =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

const baseAsset = {
  classificationStatus: 'completed' as const,
  altText: null,
  tags: [],
  customMetadata: {},
  caption: null,
  watermark: false,
  watermarkPosition: null,
  exif: null,
  createdAt: '2026-05-04T10:00:00Z',
  updatedAt: '2026-05-04T10:00:00Z',
  previewUrl: null,
  downloadUrl: null,
}

function makeItem(
  rowId: string,
  name: string,
  asset: AssetGalleryAssetData,
): AssetGalleryItemData {
  return {
    __typename: 'AssetNode',
    rowId,
    parentId: null,
    slug: name.toLowerCase().replaceAll(/[^a-z0-9]+/gu, '-'),
    name,
    orderIndex: 'a0',
    asset: makeFragmentData(
      asset,
      AssetGalleryAssetFragment,
    ) as AssetGalleryItemData['asset'],
  }
}

function makeImageItem(n: number, name: string): AssetGalleryItemData {
  return makeItem(`node-image-${n}`, name, {
    ...baseAsset,
    __typename: 'ImageAsset',
    rowId: `asset-image-${n}`,
    state: 'ready',
    category: 'image',
    contentType: 'image/jpeg',
    originalFilename: `${name}.jpg`,
    sizeBytes: String(512 * 1024 + n),
    createdAt: `2026-05-${String((n % 27) + 1).padStart(2, '0')}T10:00:00Z`,
    thumbnailUrl: TINY_IMAGE,
    previewUrl: TINY_IMAGE,
    width: 1600,
    height: 1200,
    thumbhash: SAMPLE_THUMBHASH,
  })
}

const videoItem = makeItem('node-video-1', 'Ocean video', {
  ...baseAsset,
  __typename: 'VideoAsset',
  rowId: 'asset-video-1',
  state: 'ready',
  category: 'video',
  contentType: 'video/mp4',
  originalFilename: 'ocean.mp4',
  sizeBytes: String(48 * 1024 * 1024),
  thumbnailUrl: null,
  width: 1920,
  height: 1080,
  durationSeconds: 12.4,
})

const fileItem = makeItem('node-file-1', 'Quarterly report', {
  ...baseAsset,
  __typename: 'FileAsset',
  rowId: 'asset-file-1',
  state: 'ready',
  category: 'other',
  contentType: 'application/pdf',
  originalFilename: 'report.pdf',
  sizeBytes: String(220 * 1024),
  thumbnailUrl: null,
})

const mediaItems = [makeImageItem(1, 'Zebra shot'), videoItem, fileItem]

const manyItems = Array.from({ length: 30 }, (_, index) =>
  makeImageItem(index + 2, `Photo ${String(index + 2).padStart(3, '0')}`),
)

function GridFrame({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        width: 720,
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

interface GridHostProps {
  items: AssetGalleryItemData[]
  onSortChange?: (sort: AssetGallerySortState) => void
  onEdit?: (item: AssetGalleryItemData) => void
  onDelete?: (item: AssetGalleryItemData) => void
  onActivate?: (item: AssetGalleryItemData) => void
  onLoadMore?: () => void
  hasNextPage?: boolean
  readOnly?: boolean
  uploadRows?: GalleryUploadRow[]
  onCancelUpload?: (row: GalleryUploadRow) => void
  onRetryUpload?: (row: GalleryUploadRow) => void
}

function GridHost({
  items,
  onSortChange,
  onLoadMore,
  hasNextPage = false,
  ...rest
}: GridHostProps) {
  const [sort, setSort] = useState(DEFAULT_GALLERY_SORT)
  const handleSortChange = useCallback(
    (next: AssetGallerySortState) => {
      onSortChange?.(next)
      setSort(next)
    },
    [onSortChange],
  )
  return (
    <GridFrame>
      <AssetGrid
        aria-label="Assets"
        items={items}
        totalCount={items.length}
        loading={false}
        loadingMore={false}
        hasNextPage={hasNextPage}
        onLoadMore={onLoadMore ?? (() => {})}
        sort={sort}
        onSortChange={handleSortChange}
        {...rest}
      />
    </GridFrame>
  )
}

function rowFor(canvasElement: HTMLElement, name: string) {
  return within(canvasElement).getByText(name).closest('tr') as HTMLElement
}

function makeUploadRow(
  fileId: string,
  overrides: Partial<Omit<GalleryUploadRow, 'kind' | 'id' | 'fileId'>>,
): GalleryUploadRow {
  return {
    kind: 'upload',
    id: `upload:${fileId}`,
    fileId,
    name: fileId,
    sizeBytes: undefined,
    mimeType: 'image/jpeg',
    previewUrl: undefined,
    progress: null,
    status: 'queued',
    errorMessage: undefined,
    canRetry: false,
    assetId: undefined,
    ...overrides,
  }
}

const uploadFixtures = [
  makeUploadRow('file-uploading', {
    name: 'holiday.jpg',
    sizeBytes: 640 * 1024,
    previewUrl: TINY_IMAGE,
    progress: 45,
    status: 'uploading',
  }),
  makeUploadRow('file-failed', {
    name: 'broken.mp4',
    sizeBytes: 8 * 1024 * 1024,
    mimeType: 'video/mp4',
    status: 'failed',
    errorMessage: 'The upload failed.',
    canRetry: true,
  }),
  makeUploadRow('file-processing', {
    name: 'brochure.pdf',
    sizeBytes: 300 * 1024,
    mimeType: 'application/pdf',
    status: 'processing',
    assetId: 'asset-processing-1',
  }),
  makeUploadRow('file-analyzing', {
    name: 'portrait.png',
    sizeBytes: 900 * 1024,
    previewUrl: TINY_IMAGE,
    status: 'analyzing',
    assetId: 'asset-analyzing-1',
  }),
]

const onSortChangeSpy = fn()
const onLoadMoreSpy = fn()
const onEditSpy = fn()
const onDeleteSpy = fn()
const onActivateSpy = fn()
const onCancelUploadSpy = fn()
const onRetryUploadSpy = fn()

/**
 * Asset table over the shared DataGrid: thumbnail, name, type, size and
 * created columns, server-side header sorting, endless scrolling, row
 * actions and draggable rows for folder moves.
 */
const meta = preview.meta({
  title: 'CMS/Assets/AssetGrid',
  component: AssetGrid,
  parameters: {
    layout: 'centered',
  },
})

/**
 * Image rows render a lazy thumbnail over the thumbhash placeholder; video
 * and file rows fall back to their category icon. Rows are draggable so the
 * gallery tree can accept folder moves.
 */
export const Default = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: () => <GridHost items={mediaItems} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Zebra shot')

    const imageRow = rowFor(canvasElement, 'Zebra shot')
    const img = imageRow.querySelector('img')
    expect(img).not.toBeNull()
    expect(img).toHaveAttribute('loading', 'lazy')
    expect(img).toHaveAttribute('src', TINY_IMAGE)
    expect(imageRow).toHaveAttribute('draggable', 'true')

    for (const name of ['Ocean video', 'Quarterly report']) {
      const row = rowFor(canvasElement, name)
      expect(row.querySelector('img')).toBeNull()
      expect(row.querySelector('svg')).not.toBeNull()
    }

    expect(canvas.getByTitle('video/mp4')).toHaveTextContent('Video')
    expect(canvas.getByTitle('application/pdf')).toHaveTextContent('File')
  },
})

/**
 * Sorting is manual: a header click reports the next sort state and the row
 * order stays untouched until the consumer re-queries; `aria-sort` mirrors
 * the controlled sort prop.
 */
export const Sorting = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: () => <GridHost items={mediaItems} onSortChange={onSortChangeSpy} />,
  play: async ({ canvasElement }) => {
    onSortChangeSpy.mockClear()
    const canvas = within(canvasElement)
    const nameButton = await canvas.findByRole('button', { name: 'Name' })
    const nameHeader = nameButton.closest('th')
    const createdHeader = canvas
      .getByRole('button', { name: 'Created' })
      .closest('th')

    expect(createdHeader).toHaveAttribute('aria-sort', 'none')
    expect(nameHeader).toHaveAttribute('aria-sort', 'none')

    await userEvent.click(nameButton)
    expect(onSortChangeSpy).toHaveBeenCalledWith({
      field: 'name',
      direction: 'asc',
    })
    await waitFor(() =>
      expect(nameHeader).toHaveAttribute('aria-sort', 'ascending'),
    )
    expect(createdHeader).toHaveAttribute('aria-sort', 'none')

    const firstRow = canvasElement.querySelector('tbody tr') as HTMLElement
    expect(firstRow).toHaveTextContent('Zebra shot')

    await userEvent.click(nameButton)
    expect(onSortChangeSpy).toHaveBeenLastCalledWith({
      field: 'name',
      direction: 'desc',
    })
    await waitFor(() =>
      expect(nameHeader).toHaveAttribute('aria-sort', 'descending'),
    )
  },
})

/**
 * Scrolling near the end of the loaded rows asks the consumer for the next
 * page while `hasNextPage` is true.
 */
export const InfiniteScroll = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: () => (
    <GridHost items={manyItems} hasNextPage onLoadMore={onLoadMoreSpy} />
  ),
  play: async ({ canvasElement }) => {
    onLoadMoreSpy.mockClear()
    const canvas = within(canvasElement)
    const table = await canvas.findByRole('table')
    const scroller = table.parentElement as HTMLElement

    scroller.scrollTop = scroller.scrollHeight
    fireEvent.scroll(scroller)

    await waitFor(() => expect(onLoadMoreSpy).toHaveBeenCalled())
  },
})

/**
 * Edit and delete actions per row, plus row activation. Action clicks do not
 * bubble into the row activation.
 */
export const RowActions = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: () => (
    <GridHost
      items={mediaItems}
      onEdit={onEditSpy}
      onDelete={onDeleteSpy}
      onActivate={onActivateSpy}
    />
  ),
  play: async ({ canvasElement }) => {
    onEditSpy.mockClear()
    onDeleteSpy.mockClear()
    onActivateSpy.mockClear()
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await canvas.findByText('Zebra shot')
    const imageRow = rowFor(canvasElement, 'Zebra shot')
    const openMenu = () =>
      userEvent.click(within(imageRow).getByRole('button', { name: 'Actions' }))

    await openMenu()
    await userEvent.click(await body.findByRole('menuitem', { name: 'Edit' }))
    expect(onEditSpy).toHaveBeenCalledWith(
      expect.objectContaining({ rowId: 'node-image-1' }),
    )
    expect(onActivateSpy).not.toHaveBeenCalled()

    await openMenu()
    await userEvent.click(await body.findByRole('menuitem', { name: 'Delete' }))
    expect(onDeleteSpy).toHaveBeenCalledWith(
      expect.objectContaining({ rowId: 'node-image-1' }),
    )
    expect(onActivateSpy).not.toHaveBeenCalled()

    await userEvent.click(within(imageRow).getByText('Zebra shot'))
    expect(onActivateSpy).toHaveBeenCalledWith(
      expect.objectContaining({ rowId: 'node-image-1' }),
    )
  },
})

/**
 * In-flight uploads render as rows appended after the assets, each with a
 * progress or status indicator for its stage (uploading, processing,
 * analyzing, failed). Upload rows are not draggable and offer cancel only
 * while the upload can still be aborted.
 */
export const UploadRows = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: () => (
    <GridHost
      items={mediaItems}
      uploadRows={uploadFixtures}
      onCancelUpload={onCancelUploadSpy}
      onRetryUpload={onRetryUploadSpy}
    />
  ),
  play: async ({ canvasElement }) => {
    onCancelUploadSpy.mockClear()
    onRetryUploadSpy.mockClear()
    const canvas = within(canvasElement)
    await canvas.findByText('holiday.jpg')

    const uploadingRow = rowFor(canvasElement, 'holiday.jpg')
    const progressbar = within(uploadingRow).getByRole('progressbar', {
      name: 'Uploading',
    })
    expect(progressbar).toHaveAttribute('aria-valuenow', '45')
    expect(progressbar.getBoundingClientRect().width).toBeGreaterThan(50)

    const processingRow = rowFor(canvasElement, 'brochure.pdf')
    within(processingRow).getByText('Processing')
    expect(
      within(processingRow)
        .getByRole('progressbar', { name: 'Processing' })
        .getBoundingClientRect().width,
    ).toBeGreaterThan(50)

    const analyzingRow = rowFor(canvasElement, 'portrait.png')
    within(analyzingRow).getByText('Analyzing')
    within(analyzingRow).getByRole('progressbar', { name: 'Analyzing' })
    expect(within(analyzingRow).queryAllByRole('button')).toHaveLength(0)
    expect(within(processingRow).queryAllByRole('button')).toHaveLength(0)

    const failedRow = rowFor(canvasElement, 'broken.mp4')
    within(failedRow).getByText('The upload failed.')

    await userEvent.click(
      within(uploadingRow).getByRole('button', { name: 'Cancel upload' }),
    )
    expect(onCancelUploadSpy).toHaveBeenCalledWith(
      expect.objectContaining({ fileId: 'file-uploading' }),
    )

    await userEvent.click(
      within(failedRow).getByRole('button', { name: 'Retry' }),
    )
    expect(onRetryUploadSpy).toHaveBeenCalledWith(
      expect.objectContaining({ fileId: 'file-failed' }),
    )

    expect(rowFor(canvasElement, 'Zebra shot')).toHaveAttribute(
      'draggable',
      'true',
    )
    for (const name of ['holiday.jpg', 'broken.mp4', 'brochure.pdf']) {
      expect(rowFor(canvasElement, name)).not.toHaveAttribute('draggable')
    }
  },
})

/**
 * Read-only mode hides the actions column and disables row dragging.
 */
export const ReadOnly = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: () => (
    <GridHost
      items={mediaItems}
      onEdit={onEditSpy}
      onDelete={onDeleteSpy}
      readOnly
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Zebra shot')

    expect(
      canvas.queryByRole('button', { name: 'Actions' }),
    ).not.toBeInTheDocument()
    expect(rowFor(canvasElement, 'Zebra shot')).not.toHaveAttribute('draggable')
  },
})

import { useState } from 'react'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import type { AssetGalleryItemFragment } from '#gql/graphql.js'

import { AssetEditDialog } from '#cms/assets/gallery/edit/asset-edit-dialog.jsx'
import { AssetGalleryAssetFragment } from '#cms/assets/gallery/operations.js'
import { makeFragmentData } from '#gql'
import { Button } from '#ui/button'

import { SAMPLE_THUMBHASH } from './gallery-story-mocks.js'

export const PREVIEW_URL = '/previews/sunset.jpg'

export const baseAsset = {
  __typename: 'ImageAsset' as const,
  rowId: 'asset-1',
  state: 'ready' as const,
  classificationStatus: 'completed' as const,
  revision: 1,
  category: 'image' as const,
  contentType: 'image/jpeg',
  originalFilename: 'sunset.jpg',
  sizeBytes: String(2 * 1024 * 1024),
  altText: null,
  tags: ['sunset'],
  customMetadata: { credit: 'Jane' },
  caption: null,
  watermark: false,
  watermarkPosition: null,
  exif: {
    __typename: 'AssetExif' as const,
    camera: 'FUJIFILM X-T5',
    lens: 'XF23mmF1.4 R',
    aperture: 'f/1.4',
    exposure: '1/250 s',
    iso: '320',
    focalLength: '23 mm',
    capturedAt: '2026-05-04T10:30:00',
  },
  createdAt: '2026-06-01T10:00:00Z',
  updatedAt: '2026-06-02T10:00:00Z',
  thumbnailUrl: null,
  previewUrl: PREVIEW_URL,
  downloadUrl: '/downloads/sunset.jpg',
  width: 1600,
  height: 900,
  thumbhash: SAMPLE_THUMBHASH,
}

const item: AssetGalleryItemFragment = {
  __typename: 'AssetNode',
  rowId: 'node-1',
  parentId: null,
  slug: 'sunset-jpg',
  name: 'sunset.jpg',
  orderIndex: 'a0',
  asset: makeFragmentData(
    baseAsset,
    AssetGalleryAssetFragment,
  ) as AssetGalleryItemFragment['asset'],
}

/** The edit dialog for the sample asset, open from the start. */
export function AssetEditDialogHost({ readOnly }: { readOnly?: boolean }) {
  const [open, setOpen] = useState(true)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open edit dialog</Button>
      <AssetEditDialog
        item={item}
        open={open}
        onOpenChange={setOpen}
        readOnly={readOnly}
      />
    </>
  )
}

export type DialogBody = ReturnType<typeof within>

export async function awaitAssetDialog(canvasElement: HTMLElement) {
  const body = within(canvasElement.ownerDocument.body)
  await waitFor(
    () =>
      expect(body.getByRole('tab', { name: 'Settings' })).toBeInTheDocument(),
    { timeout: 10000 },
  )
  return body
}

export async function openTab(body: DialogBody, name: string) {
  await userEvent.click(body.getByRole('tab', { name }))
}

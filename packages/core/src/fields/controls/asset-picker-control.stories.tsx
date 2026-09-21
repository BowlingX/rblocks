import { useState } from 'react'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import {
  ASSET_ID,
  awaitImageEditDialog,
  withGoneAsset,
  withLibraryRecord,
} from '#cms/assets/image-edit/__fixtures__/image-edit-story-fixtures.jsx'

import type { AssetFieldValue } from '../asset/types.js'

import { AssetListPickerControl } from './asset-list-picker-control.js'
import { AssetPickerControl } from './asset-picker-control.js'

const imageMarker = (id: string): AssetFieldValue => ({
  $asset: true,
  id,
  kind: 'image',
})

const videoMarker = (id: string): AssetFieldValue => ({
  $asset: true,
  id,
  kind: 'video',
})

const noop = () => {}

const assetId = (n: number) => `${`${n}`.repeat(8)}-1111-4111-8111-111111111111`

async function rotateAndApply(canvasElement: HTMLElement) {
  const body = await awaitImageEditDialog(canvasElement)
  await userEvent.click(body.getByRole('button', { name: /rotate right/iu }))
  await userEvent.click(body.getByRole('button', { name: 'Apply' }))
}

/**
 * Built-in asset field controls: a preview + gallery picker that stores the
 * `$asset` marker. The gallery dialog opens from the pick tile or the
 * thumbnail; the preview and chip removal work without it.
 */
const meta = preview.meta({
  title: 'Fields/Asset',
  parameters: { layout: 'padded' },
  decorators: [withLibraryRecord],
})

function SingleHarness({
  initial,
  readOnly,
  imageEdit,
}: {
  initial?: AssetFieldValue | null
  readOnly?: boolean
  imageEdit?: boolean
}) {
  const [value, setValue] = useState<AssetFieldValue | null>(initial ?? null)
  return (
    <div style={{ width: 360 }}>
      <AssetPickerControl
        id="asset"
        value={value}
        onChange={setValue}
        onFocus={noop}
        onBlur={noop}
        readOnly={readOnly}
        options={{ imageEdit }}
      />
      <p data-testid="value">{JSON.stringify(value)}</p>
    </div>
  )
}

/** The empty single control is one clickable pick tile. */
export const SingleEmpty = meta.story({
  render: () => <SingleHarness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(
      await canvas.findByRole('button', { name: /pick asset/iu }),
    ).toBeInTheDocument()
    expect(
      canvas.queryByRole('button', { name: /remove asset/iu }),
    ).not.toBeInTheDocument()
    expect(canvas.getByTestId('value')).toHaveTextContent('null')
  },
})

/**
 * A picked asset renders a chip whose thumbnail opens the gallery and whose X
 * overlay removes it; removal hands focus to the pick tile.
 */
export const SingleWithValue = meta.story({
  render: () => (
    <SingleHarness
      initial={imageMarker('a1b2c3d4-1234-4abc-8def-1234567890ab')}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const change = await canvas.findByRole('button', {
      name: /change asset/iu,
    })
    expect(change).toBeInTheDocument()
    expect(within(change).queryByRole('button')).not.toBeInTheDocument()
    expect(canvasElement.querySelector('img')).toHaveAttribute(
      'srcset',
      expect.stringContaining('dpr:2'),
    )
    await userEvent.click(
      canvas.getByRole('button', { name: /remove asset/iu }),
    )
    await waitFor(() => {
      expect(canvas.getByTestId('value')).toHaveTextContent('null')
    })
    await waitFor(() => {
      expect(canvas.getByRole('button', { name: /pick asset/iu })).toHaveFocus()
    })
  },
})

/** An asset deleted from the library shows a removed tile without an image request and a disabled crop button; changing and removing still work. */
export const SingleGoneAsset = meta.story({
  decorators: [withGoneAsset],
  render: () => <SingleHarness initial={imageMarker(ASSET_ID)} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText('This asset is no longer in the library'),
    ).toBeInTheDocument()
    await expect(canvasElement.querySelector('img')).toBeNull()
    await expect(
      canvas.getByRole('button', { name: /edit image/iu }),
    ).toBeDisabled()
    await expect(
      canvas.getByRole('button', { name: /change asset/iu }),
    ).toBeEnabled()
    await expect(
      canvas.getByRole('button', { name: /remove asset/iu }),
    ).toBeEnabled()
  },
})

/**
 * Non-image assets render the category icon inside the clickable chip, and
 * offer no crop editor, because only images can be cropped.
 */
export const SingleNonImage = meta.story({
  render: () => (
    <SingleHarness
      initial={videoMarker('b2c3d4e5-2345-4bcd-9ef0-234567890abc')}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(
      await canvas.findByRole('button', { name: /change asset/iu }),
    ).toBeInTheDocument()
    expect(
      canvas.queryByRole('button', { name: /edit image/iu }),
    ).not.toBeInTheDocument()
    await userEvent.click(
      canvas.getByRole('button', { name: /remove asset/iu }),
    )
    await waitFor(() => {
      expect(canvas.getByTestId('value')).toHaveTextContent('null')
    })
  },
})

/** Read-only single control shows a quiet chip: no removal, no gallery. */
export const SingleReadOnly = meta.story({
  render: () => (
    <SingleHarness
      initial={imageMarker('a1b2c3d4-1234-4abc-8def-1234567890ab')}
      readOnly
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(
      await canvas.findByRole('button', { name: /change asset/iu }),
    ).toHaveAttribute('aria-disabled', 'true')
    expect(
      canvas.queryByRole('button', { name: /remove asset/iu }),
    ).not.toBeInTheDocument()
  },
})

function MultiHarness({
  initial,
  width = 360,
}: {
  initial?: AssetFieldValue[]
  width?: number
}) {
  const [value, setValue] = useState<AssetFieldValue[]>(initial ?? [])
  return (
    <div style={{ width }}>
      <AssetListPickerControl
        id="assets"
        value={value}
        onChange={setValue}
        onFocus={noop}
        onBlur={noop}
        options={{ maxItems: 4 }}
      />
      <p data-testid="value">{JSON.stringify(value.map((v) => v.id))}</p>
      <p data-testid="edits">
        {JSON.stringify(value.map((v) => v.image ?? null))}
      </p>
    </div>
  )
}

/** At the maxItems cap the add tile is disabled until an asset is removed. */
export const MultiAtCap = meta.story({
  render: () => (
    <MultiHarness
      initial={[
        imageMarker(assetId(1)),
        imageMarker(assetId(2)),
        imageMarker(assetId(3)),
        imageMarker(assetId(4)),
      ]}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(
      await canvas.findByRole('button', { name: /add assets/iu }),
    ).toHaveAttribute('aria-disabled', 'true')
    const removes = canvas.getAllByRole('button', { name: /remove asset/iu })
    await userEvent.click(removes[0]!)
    await waitFor(() => {
      expect(
        canvas.getByRole('button', { name: /add assets/iu }),
      ).toHaveAttribute('aria-disabled', 'false')
    })
  },
})

/** The multi control renders removable chips followed by the add tile. */
export const MultiWithValues = meta.story({
  render: () => (
    <MultiHarness
      initial={[imageMarker(assetId(1)), imageMarker(assetId(2))]}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const removes = await canvas.findAllByRole('button', {
      name: /remove asset/iu,
    })
    expect(removes).toHaveLength(2)
    expect(
      canvas.getByRole('button', { name: /add assets/iu }),
    ).toBeInTheDocument()
    expect(
      canvas.queryByRole('button', { name: /change asset/iu }),
    ).not.toBeInTheDocument()
    await userEvent.click(removes[0]!)
    await waitFor(() => {
      expect(canvas.getByTestId('value')).toHaveTextContent(
        JSON.stringify([assetId(2)]),
      )
    })
    await waitFor(() => {
      expect(canvas.getByRole('button', { name: /add assets/iu })).toHaveFocus()
    })
  },
})

/**
 * A picked image grows a crop affordance beside the remove one, opening the
 * per-placement editor. Applying writes the edit back onto the same marker.
 */
export const SingleEditImage = meta.story({
  render: () => <SingleHarness initial={imageMarker(ASSET_ID)} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('button', { name: /edit image/iu }),
    )

    await rotateAndApply(canvasElement)

    await waitFor(() => {
      const stored = JSON.parse(
        canvas.getByTestId('value').textContent!,
      ) as AssetFieldValue
      expect(stored.id).toBe(ASSET_ID)
      expect(stored.image).toEqual({ rotate: 90 })
    })
  },
})

/** Each chip carries its own crop affordance, writing back to that entry alone. */
export const MultiEditImage = meta.story({
  render: () => (
    <MultiHarness initial={[imageMarker(assetId(1)), imageMarker(ASSET_ID)]} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const edits = await canvas.findAllByRole('button', {
      name: /edit image/iu,
    })
    expect(edits).toHaveLength(2)
    await userEvent.click(edits[1]!)

    await rotateAndApply(canvasElement)

    await waitFor(() => {
      expect(canvas.getByTestId('edits')).toHaveTextContent(
        JSON.stringify([null, { rotate: 90 }]),
      )
    })
  },
})

/** Wrapped rows need more room than columns: the overlays overhang the tile. */
export const MultiWrapped = meta.story({
  render: () => (
    <MultiHarness
      width={160}
      initial={[1, 2, 3, 4].map((n) => imageMarker(assetId(n)))}
    />
  ),
})

/** Read-only hides the crop affordance along with removal. */
export const SingleReadOnlyNoEdit = meta.story({
  render: () => <SingleHarness initial={imageMarker(ASSET_ID)} readOnly />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(
      await canvas.findByRole('button', { name: /change asset/iu }),
    ).toBeInTheDocument()
    expect(
      canvas.queryByRole('button', { name: /edit image/iu }),
    ).not.toBeInTheDocument()
  },
})

/** `imageEdit: false` drops the crop affordance but keeps picking and removal. */
export const SingleWithoutImageEdit = meta.story({
  render: () => (
    <SingleHarness initial={imageMarker(ASSET_ID)} imageEdit={false} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(
      await canvas.findByRole('button', { name: /remove asset/iu }),
    ).toBeInTheDocument()
    expect(
      canvas.queryByRole('button', { name: /edit image/iu }),
    ).not.toBeInTheDocument()
  },
})

import { useState } from 'react'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'

import type { AssetFieldValue } from '../asset/types.js'

import { AssetListPickerControl } from './asset-list-picker-control.js'
import { AssetPickerControl } from './asset-picker-control.js'

const SAMPLE_THUMBHASH = '1QcSHQRnh493V4dIh4eXh1h4kJUI'

const imageMarker = (id: string): AssetFieldValue => ({
  $asset: true,
  id,
  kind: 'image',
  width: 800,
  height: 600,
  thumbhash: SAMPLE_THUMBHASH,
})

const videoMarker = (id: string): AssetFieldValue => ({
  $asset: true,
  id,
  kind: 'video',
  width: 1920,
  height: 1080,
})

const noop = () => {}

/**
 * Built-in asset field controls: a preview + gallery picker that stores the
 * `$asset` marker. The gallery dialog opens from the pick tile or the
 * thumbnail; the preview and chip removal work without it.
 */
const meta = preview.meta({
  title: 'Fields/Asset',
  parameters: { layout: 'padded' },
})

function SingleHarness({
  initial,
  readOnly,
}: {
  initial?: AssetFieldValue | null
  readOnly?: boolean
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

/** Non-image assets render the category icon inside the clickable chip. */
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

function MultiHarness({ initial }: { initial?: AssetFieldValue[] }) {
  const [value, setValue] = useState<AssetFieldValue[]>(initial ?? [])
  return (
    <div style={{ width: 360 }}>
      <AssetListPickerControl
        id="assets"
        value={value}
        onChange={setValue}
        onFocus={noop}
        onBlur={noop}
        options={{ maxItems: 4 }}
      />
      <p data-testid="value">{JSON.stringify(value.map((v) => v.id))}</p>
    </div>
  )
}

/** At the maxItems cap the add tile is disabled until an asset is removed. */
export const MultiAtCap = meta.story({
  render: () => (
    <MultiHarness
      initial={[
        imageMarker('11111111-1111-4111-8111-111111111111'),
        imageMarker('22222222-2222-4222-8222-222222222222'),
        imageMarker('33333333-3333-4333-8333-333333333333'),
        imageMarker('44444444-4444-4444-8444-444444444444'),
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
      initial={[
        imageMarker('11111111-1111-4111-8111-111111111111'),
        imageMarker('22222222-2222-4222-8222-222222222222'),
      ]}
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
        JSON.stringify(['22222222-2222-4222-8222-222222222222']),
      )
    })
    await waitFor(() => {
      expect(canvas.getByRole('button', { name: /add assets/iu })).toHaveFocus()
    })
  },
})

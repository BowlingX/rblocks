import { useState } from 'react'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { storyTreeHandlers } from '#cms/document-tree/__fixtures__/story-tree.js'
import {
  galleryStoryHandlers,
  withGalleryProviders,
} from '#tiptap/__fixtures__/asset-gallery-story-fixtures.jsx'

import type { LinkFormValues } from './link-mark-values.js'

import { EMPTY_LINK_FORM_VALUES } from './link-mark-values.js'
import { LinkPopoverForm } from './link-popover-form.js'

/**
 * The link picker's form: a destination switch, the matching picker, and the
 * options every destination shares.
 */
const meta = preview.meta({
  title: 'Tiptap/LinkPopoverForm',
  parameters: { layout: 'padded' },
  beforeEach({ msw }) {
    msw.use(...storyTreeHandlers, ...galleryStoryHandlers)
  },
  decorators: [withGalleryProviders],
})

function Harness({
  initialValues = EMPTY_LINK_FORM_VALUES,
  assets,
  editing,
}: {
  initialValues?: LinkFormValues
  assets?: { accept?: ('image' | 'video' | 'other')[] } | null
  editing?: boolean
}) {
  const [submitted, setSubmitted] = useState<LinkFormValues | null>(null)
  const [removed, setRemoved] = useState(false)
  return (
    <div style={{ width: 420 }}>
      <LinkPopoverForm
        assets={assets}
        initialValues={initialValues}
        editing={editing}
        onSubmit={setSubmitted}
        onRemove={() => setRemoved(true)}
        onCancel={() => {}}
      />
      <p data-testid="submitted">{JSON.stringify(submitted)}</p>
      <p data-testid="removed">{String(removed)}</p>
    </div>
  )
}

/** The options group ships collapsed, so its fields mount only once opened. */
async function openOptions(canvas: ReturnType<typeof within>) {
  await userEvent.click(
    await canvas.findByRole('button', { name: /options/iu }),
  )
}

async function typeUrl(canvasElement: HTMLElement, value: string) {
  const canvas = within(canvasElement)
  await userEvent.type(
    await canvas.findByRole('textbox', { name: 'URL' }),
    value,
  )
  return canvas
}

/** Without an `assets` config the destination switch offers two options, not three. */
export const WithoutAssets = meta.story({
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => {
      expect(canvas.getByRole('radiogroup')).toBeInTheDocument()
    })
    expect(canvas.getByRole('radio', { name: 'Document' })).toBeInTheDocument()
    expect(canvas.getByRole('radio', { name: 'External' })).toBeInTheDocument()
    expect(canvas.queryByRole('radio', { name: 'Asset' })).toBeNull()
  },
})

/** An `assets` config adds the asset destination. */
export const WithAssets = meta.story({
  render: () => <Harness assets={{ accept: ['image'] }} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() => {
      expect(canvas.getByRole('radio', { name: 'Asset' })).toBeInTheDocument()
    })
  },
})

/** Submitting an external link reports the whole value, options included. */
export const SubmitsExternalLink = meta.story({
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    const canvas = await typeUrl(canvasElement, 'https://example.com')
    await openOptions(canvas)
    await userEvent.type(
      await canvas.findByRole('textbox', { name: 'Anchor' }),
      'plans',
    )
    await userEvent.click(canvas.getByRole('button', { name: 'Add link' }))

    await waitFor(() => {
      expect(canvas.getByTestId('submitted')).toHaveTextContent(
        'https://example.com',
      )
    })
    expect(canvas.getByTestId('submitted')).toHaveTextContent('plans')
  },
})

/** An unsafe URL blocks submit and shows the field's own message. */
export const RefusesUnsafeUrl = meta.story({
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    const canvas = await typeUrl(canvasElement, 'javascript:alert(1)')
    await userEvent.click(canvas.getByRole('button', { name: 'Add link' }))

    await waitFor(() => {
      expect(
        canvasElement.querySelector('[aria-label="Error message"]'),
      ).toBeInTheDocument()
    })
    expect(canvas.getByTestId('submitted')).toHaveTextContent('null')
  },
})

/** Switching the destination swaps the picker and keeps the shared options. */
export const SwitchesDestination = meta.story({
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await openOptions(canvas)
    await userEvent.type(
      await canvas.findByRole('textbox', { name: 'Query' }),
      'utm_source=news',
    )
    await userEvent.click(canvas.getByRole('radio', { name: 'Document' }))

    await waitFor(() => {
      expect(canvas.queryByRole('textbox', { name: 'URL' })).toBeNull()
    })
    expect(canvas.getByRole('textbox', { name: 'Query' })).toHaveValue(
      'utm_source=news',
    )
  },
})

/** Editing offers two icon actions: remove the link, and open it in a new tab. */
export const FooterActionsWhileEditing = meta.story({
  render: () => (
    <Harness
      editing
      initialValues={{
        destination: { kind: 'external', url: 'https://example.com' },
        options: { target: '_self' },
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(
      await canvas.findByRole('button', { name: 'Remove link' }),
    ).toBeEnabled()
    expect(
      canvas.getByRole('button', { name: 'Open in a new tab' }),
    ).toBeEnabled()
  },
})

/** With no destination picked yet there is nothing to open. */
export const OpenActionDisabledWithoutDestination = meta.story({
  render: () => <Harness editing />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(
      await canvas.findByRole('button', { name: 'Open in a new tab' }),
    ).toBeDisabled()
  },
})

/** The remove action only exists while editing an existing link. */
export const RemovesOnlyWhenEditing = meta.story({
  render: () => (
    <Harness
      editing
      initialValues={{
        destination: { kind: 'external', url: 'https://example.com' },
        options: { target: '_self' },
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Remove link' }),
    )
    await waitFor(() => {
      expect(canvas.getByTestId('removed')).toHaveTextContent('true')
    })
  },
})

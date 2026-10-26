import { useState } from 'react'

import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'

import { TagInput } from './tag-input.js'

function Host({ normalize }: { normalize?: (tag: string) => string }) {
  const [value, setValue] = useState<string[]>(['example.com'])
  return (
    <div style={{ width: 360 }}>
      <TagInput
        value={value}
        onValueChange={setValue}
        normalize={normalize}
        inputProps={{ 'aria-label': 'Allowed domains' }}
      />
    </div>
  )
}

async function addTag(canvasElement: HTMLElement, tag: string) {
  const canvas = within(canvasElement)
  const body = within(canvasElement.ownerDocument.body)
  const input = canvas.getByLabelText('Allowed domains')
  await userEvent.click(input)
  await userEvent.type(input, tag)
  await userEvent.click(
    await body.findByRole('option', { name: `Add "${tag}"` }),
  )
}

const meta = preview.meta({
  title: 'UI/Form/TagInput',
  component: TagInput,
})

/** Choosing the "Add" entry turns the typed text into a chip; the chip's button removes it again. */
export const Default = meta.story({
  render: () => <Host />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await addTag(canvasElement, 'corp.example')
    await waitFor(() =>
      expect(canvas.getAllByRole('button', { name: 'Remove' })).toHaveLength(2),
    )
    await userEvent.click(canvas.getAllByRole('button', { name: 'Remove' })[1]!)
    await waitFor(() =>
      expect(canvas.getAllByRole('button', { name: 'Remove' })).toHaveLength(1),
    )
  },
})

/** A normalizer lower-cases input and drops anything it returns empty. */
export const Normalized = meta.story({
  render: () => (
    <Host
      normalize={(tag) => (tag.includes('.') ? tag.trim().toLowerCase() : '')}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await addTag(canvasElement, 'Acme.IO')
    await waitFor(() => expect(canvas.getByText('acme.io')).toBeInTheDocument())
    await addTag(canvasElement, 'nodot')
    await waitFor(() =>
      expect(canvas.getAllByRole('button', { name: 'Remove' })).toHaveLength(2),
    )
  },
})

/** A read-only tag input keeps its chips valid ARIA: they carry no `aria-readonly`. */
export const ReadOnly = meta.story({
  render: () => (
    <div style={{ width: 360 }}>
      <TagInput
        value={['example.com', 'corp.example']}
        onValueChange={() => {}}
        readOnly
        inputProps={{ 'aria-label': 'Allowed domains' }}
      />
    </div>
  ),
})

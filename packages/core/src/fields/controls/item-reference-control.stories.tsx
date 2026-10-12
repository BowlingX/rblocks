import { useState } from 'react'

import { ApolloProvider } from '@apollo/client/react'
import { noop } from 'es-toolkit'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { createStoryApolloClient } from '#cms/apollo/apollo.story-fixtures.js'
import {
  collectionStoryHandlers,
  seedItems,
} from '#cms/collections/__fixtures__/collection-story-mocks.js'

import type { ItemReferenceValue } from '../reference/types.js'

import { ItemReferenceControl } from './item-reference-control.js'

const CATEGORIES = { collection: 'categories' }

function Harness({ initial = null }: { initial?: ItemReferenceValue | null }) {
  const [client] = useState(createStoryApolloClient)
  const [value, setValue] = useState(initial)
  return (
    <ApolloProvider client={client}>
      <div style={{ width: 360 }}>
        <label htmlFor="category">Category</label>
        <ItemReferenceControl
          id="category"
          value={value}
          onChange={setValue}
          onFocus={noop}
          onBlur={noop}
          options={CATEGORIES}
        />
        <p data-testid="value">{JSON.stringify(value)}</p>
      </div>
    </ApolloProvider>
  )
}

/** `reference(collection)` picks items of a collection by their title, drafts included, with each item's publish status. */
const meta = preview.meta({
  title: 'Fields/Reference',
  parameters: { layout: 'padded' },
  beforeEach({ msw }) {
    msw.use(...collectionStoryHandlers(seedItems(0, 3)))
  },
})

export const PicksDraftItems = meta.story({
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(canvas.getByRole('combobox'))
    const draft = await body.findByRole('option', { name: /Category 002/u })
    await expect(draft).toHaveTextContent('Draft')
    await userEvent.click(draft)
    await waitFor(() =>
      expect(canvas.getByTestId('value')).toHaveTextContent(
        JSON.stringify(itemValue('categories-002')),
      ),
    )
  },
})

function itemValue(id: string): ItemReferenceValue {
  return { $item: true, collection: 'categories', id }
}

/** A stored reference shows the item's title. */
export const ResolvesStoredItem = meta.story({
  render: () => <Harness initial={itemValue('categories-001')} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() =>
      expect(canvas.getByRole('combobox')).toHaveValue('Category 001'),
    )
  },
})

/** A reference to an item that no longer exists stays until it is cleared. */
export const MissingItem = meta.story({
  render: () => <Harness initial={itemValue('categories-999')} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() =>
      expect(canvas.getByRole('combobox')).toHaveValue('Missing item'),
    )
  },
})

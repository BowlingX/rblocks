import { type ReactNode, useState } from 'react'

import { ApolloProvider, useApolloClient } from '@apollo/client/react'
import { noop } from 'es-toolkit'
import { HttpResponse } from 'msw'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import {
  type WorkspaceConfigValue,
  WorkspaceConfigProvider,
} from '#app/workspace-config.jsx'
import { createStoryApolloClient } from '#cms/apollo/apollo.story-fixtures.js'
import {
  collectionStoryHandlers,
  seedItems,
  seedTopics,
  storyCollections,
} from '#cms/collections/__fixtures__/collection-story-mocks.js'
import { CollectionItemContext } from '#cms/collections/collection-item-context.js'
import { collectionVersions } from '#cms/collections/collection-versions.js'
import { mockCollectionItemCountQueryBlocks } from '#cms/static/__mocks__/msw.js'
import { defineCollection } from '#schema/collection.js'

import type { ItemReferenceValue } from '../reference/types.js'

import { itemReference } from '../reference/helpers.js'
import {
  ItemReferenceControl,
  ItemReferenceListControl,
} from './item-reference-control.js'
import { TREE_PICKER_MAX } from './item-reference-tree.js'

const workspaceConfig: WorkspaceConfigValue = {
  schemaRegistry: {},
  componentRegistry: {},
  collections: {
    ...storyCollections,
    topics: defineCollection({ ...storyCollections.topics, publishable: true }),
  },
}

interface HarnessProps {
  collection: string
  initial?: ItemReferenceValue | null
  /** Renders the list control with this cap and these items. */
  list?: { maxItems: number; initial: ItemReferenceValue[] }
  /** The item the surrounding item form edits. */
  editing?: string
  children?: ReactNode
}

function SingleField({
  collection,
  initial = null,
}: Pick<HarnessProps, 'collection' | 'initial'>) {
  const [value, setValue] = useState(initial)
  return (
    <>
      <ItemReferenceControl
        id="reference"
        value={value}
        onChange={setValue}
        onFocus={noop}
        onBlur={noop}
        options={{ collection }}
        placeholder="Pick an item"
      />
      <p data-testid="value">{JSON.stringify(value)}</p>
    </>
  )
}

function ListField({
  collection,
  list,
}: Pick<HarnessProps, 'collection'> & {
  list: NonNullable<HarnessProps['list']>
}) {
  const [value, setValue] = useState(list.initial)
  return (
    <ItemReferenceListControl
      id="reference"
      value={value}
      onChange={setValue}
      onFocus={noop}
      onBlur={noop}
      options={{ collection, maxItems: list.maxItems }}
    />
  )
}

function Harness({
  collection,
  initial,
  list,
  editing,
  children,
}: HarnessProps) {
  const [client] = useState(createStoryApolloClient)
  return (
    <ApolloProvider client={client}>
      <WorkspaceConfigProvider value={workspaceConfig}>
        <CollectionItemContext
          value={editing ? { collection, itemId: editing } : null}
        >
          <div style={{ width: 360 }}>
            <label htmlFor="reference">Reference</label>
            {list ? (
              <ListField collection={collection} list={list} />
            ) : (
              <SingleField collection={collection} initial={initial} />
            )}
            {children}
          </div>
        </CollectionItemContext>
      </WorkspaceConfigProvider>
    </ApolloProvider>
  )
}

/** `reference(collection)` picks items of a collection by their title, drafts included, with each item's publish status. */
const meta = preview.meta({
  title: 'Fields/Reference',
  parameters: { layout: 'padded' },
  beforeEach({ msw }) {
    msw.use(...collectionStoryHandlers([...seedItems(0, 3), ...seedTopics()]))
  },
})

const category = (id: string) => itemReference('categories', id)
const topic = (id: string) => itemReference('topics', id)

const expectValue = (canvas: ReturnType<typeof within>, value: unknown) =>
  waitFor(() =>
    expect(canvas.getByTestId('value')).toHaveTextContent(
      JSON.stringify(value),
    ),
  )

export const PicksDraftItems = meta.story({
  render: () => <Harness collection="categories" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(canvas.getByRole('combobox'))
    const draft = await body.findByRole('option', { name: /Category 002/u })
    await expect(draft).toHaveTextContent('Draft')
    await userEvent.click(draft)
    await expectValue(canvas, category('categories-002'))
  },
})

/** A stored reference shows the item's title. */
export const ResolvesStoredItem = meta.story({
  render: () => (
    <Harness collection="categories" initial={category('categories-001')} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() =>
      expect(canvas.getByRole('combobox')).toHaveValue('Category 001'),
    )
  },
})

/** A reference to an item that no longer exists stays until it is cleared. */
export const MissingItem = meta.story({
  render: () => (
    <Harness collection="categories" initial={category('categories-999')} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await waitFor(() =>
      expect(canvas.getByRole('combobox')).toHaveValue('Missing item'),
    )
  },
})

/** With `maxItems`, a list that fills up disables the other items at once, offering only its own until one is removed. */
export const FullList = meta.story({
  render: () => (
    <Harness
      collection="categories"
      list={{ maxItems: 2, initial: [category('categories-000')] }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(canvas.getByRole('combobox'))
    await userEvent.click(
      await body.findByRole('option', { name: /Category 001/u }),
    )
    await waitFor(() =>
      expect(
        body.getByRole('option', { name: /Category 002/u }),
      ).toHaveAttribute('aria-disabled', 'true'),
    )
    await expect(
      body.getByRole('option', { name: /Category 000/u }),
    ).not.toHaveAttribute('aria-disabled', 'true')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(body.queryByRole('listbox')).toBeNull())
  },
})

let renameItems = seedItems(0, 3)

function RenameCategory() {
  const client = useApolloClient()
  const rename = () => {
    renameItems[1]!.draftData['name'] = 'Renamed category'
    collectionVersions(client).bump(new Set(['categories']))
  }
  return (
    <button type="button" onClick={rename}>
      Rename
    </button>
  )
}

/** Picked items follow renames of their items, e.g. by another editor, without reopening the list. */
export const FollowsRenames = meta.story({
  beforeEach({ msw }) {
    renameItems = seedItems(0, 3)
    msw.use(...collectionStoryHandlers(renameItems))
  },
  render: () => (
    <Harness
      collection="categories"
      list={{ maxItems: 3, initial: [category('categories-001')] }}
    >
      <RenameCategory />
    </Harness>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Category 001')
    await userEvent.click(canvas.getByRole('button', { name: 'Rename' }))
    await expect(
      await canvas.findByText('Renamed category'),
    ).toBeInTheDocument()
  },
})

const openTree = (canvas: ReturnType<typeof within>) =>
  userEvent.click(canvas.getByRole('button', { name: 'Show options' }))

const topicRow = (body: ReturnType<typeof within>, name: string) =>
  body.findByRole('treeitem', {
    name: (_: string, row: Element) =>
      within(row as HTMLElement).queryAllByText(name).length > 0,
  })

async function expand(body: ReturnType<typeof within>, name: string) {
  const row = await topicRow(body, name)
  await userEvent.click(within(row).getByRole('button', { name: 'Expand' }))
}

/** A reference into a tree collection picks from the tree, loaded on first open, with each item's status under its title and the picked item shown as its path. */
export const PicksFromTree = meta.story({
  render: () => <Harness collection="topics" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await openTree(canvas)
    await expand(body, 'Topic A')
    const row = await topicRow(body, 'Topic A2')
    await expect(within(row).getByText('Draft')).toBeInTheDocument()
    await userEvent.click(row)
    await expectValue(canvas, topic('topics-002'))
    await expect(canvas.getByText('Topic A / Topic A2')).toBeInTheDocument()
  },
})

/** Before the tree loads, a picked item reads as its path. */
export const StoredTreeItem = meta.story({
  render: () => <Harness collection="topics" initial={topic('topics-003')} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText('Topic A / Topic A2 / Topic A2x'),
    ).toBeInTheDocument()
  },
})

/** A parent field shows the edited item and the items below it disabled. */
export const HidesOwnSubtree = meta.story({
  render: () => <Harness collection="topics" editing="topics-002" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await openTree(canvas)
    await expand(body, 'Topic A')
    await expand(body, 'Topic A2')
    const own = await topicRow(body, 'Topic A2x')
    await expect(own).toHaveAttribute('aria-disabled', 'true')
    await userEvent.click(own)
    await userEvent.click(await topicRow(body, 'Topic A1'))
    await expectValue(canvas, topic('topics-001'))
  },
})

/** A stored id that resolves to no item reads as missing. */
export const MissingTreeItem = meta.story({
  render: () => <Harness collection="topics" initial={topic('topics-999')} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Missing item')).toBeInTheDocument()
  },
})

/** A full list keeps the boxes of the other items but disables them. */
export const FullTreeList = meta.story({
  render: () => (
    <Harness
      collection="topics"
      list={{
        maxItems: 2,
        initial: [topic('topics-000'), topic('topics-005')],
      }}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await openTree(canvas)
    await expect(
      within(await topicRow(body, 'Topic A')).getByRole('checkbox'),
    ).not.toHaveAttribute('data-disabled')
    await expand(body, 'Topic A')
    await expect(
      within(await topicRow(body, 'Topic A1')).getByRole('checkbox'),
    ).toHaveAttribute('data-disabled')
  },
})

/** Above the tree picker's cap the field searches instead, labelling each topic with its path and still leaving out the edited item's subtree. */
export const LargeTreeSearch = meta.story({
  beforeEach({ msw }) {
    msw.use(
      mockCollectionItemCountQueryBlocks(({ variables }) =>
        HttpResponse.json({
          data: {
            collectionByName: {
              rowId: variables.name,
              itemCount: TREE_PICKER_MAX + 1,
            },
          },
        }),
      ),
    )
  },
  render: () => <Harness collection="topics" editing="topics-002" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(await canvas.findByRole('combobox'))
    await expect(
      await body.findByRole('option', { name: /Topic A \/ Topic A1/u }),
    ).toBeInTheDocument()
    await expect(
      body.queryByRole('option', { name: /Topic A2/u }),
    ).not.toBeInTheDocument()
  },
})

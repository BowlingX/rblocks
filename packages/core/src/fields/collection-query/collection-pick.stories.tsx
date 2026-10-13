import { expect, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { itemReference } from '#fields/reference/helpers.js'
import { field } from '#schema/fields/index.js'

import {
  articleId,
  fieldCollections,
  collectionFieldHandlers,
  expectResolvedItems,
  topicId,
} from './collection-field-data.story-fixtures.js'
import { CollectionFieldsStory } from './collection-fields.story-fixtures.jsx'
import { collectionPick } from './collection-pick.js'

const { articles, topics } = fieldCollections

/** `collectionPick(collection, { max })`: items editors pick in order; the component receives them in that order. */
const meta = preview.meta({
  title: 'Fields/Collections/Pick',
  parameters: { layout: 'padded' },
  beforeEach({ msw }) {
    msw.use(...collectionFieldHandlers())
  },
})

const article = (index: number) => itemReference('articles', articleId(index))

const pickProps = field.object({
  picked: collectionPick(articles, { label: 'Picked articles', max: 3 }),
})

/** Picks render as chips above the full-width picker; the resolved items keep the pick order. */
export const PickItems = meta.story({
  render: () => (
    <CollectionFieldsStory
      props={pickProps}
      initial={{ picked: { items: [article(2), article(0)] } }}
    />
  ),
  play: async ({ canvasElement }) => {
    await expectResolvedItems(canvasElement, 'picked', [
      'Article 03',
      'Article 01',
    ])
  },
})

const treeProps = field.object({
  picked: collectionPick(topics, { label: 'Topics', max: 4 }),
})

/** A tree collection picks from the tree. */
export const PickFromTree = meta.story({
  render: () => (
    <CollectionFieldsStory
      props={treeProps}
      initial={{ picked: { items: [itemReference('topics', topicId(3))] } }}
    />
  ),
  play: async ({ canvasElement }) => {
    await expectResolvedItems(canvasElement, 'picked', ['Topic A2x'])
  },
})

const fullProps = field.object({
  picked: collectionPick(articles, { label: 'Picked articles', max: 2 }),
})

/** With `max` items picked, the remaining options are disabled. */
export const FullPick = meta.story({
  render: () => (
    <CollectionFieldsStory
      props={fullProps}
      initial={{ picked: { items: [article(0), article(1)] } }}
    />
  ),
  play: async ({ canvasElement }) => {
    await expectResolvedItems(canvasElement, 'picked', [
      'Article 01',
      'Article 02',
    ])
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('combobox'))
    const option = await within(canvasElement.ownerDocument.body).findByRole(
      'option',
      { name: /Article 03/u },
    )
    expect(option).toHaveAttribute('aria-disabled', 'true')
  },
})

/** A picked item that no longer exists stays visible as missing and resolves to nothing. */
export const MissingItem = meta.story({
  render: () => (
    <CollectionFieldsStory
      props={pickProps}
      initial={{ picked: { items: [article(99)] } }}
    />
  ),
  play: async ({ canvasElement }) => {
    await expectResolvedItems(canvasElement, 'picked', [])
    await expect(
      await within(canvasElement).findByText(/missing/iu),
    ).toBeInTheDocument()
  },
})

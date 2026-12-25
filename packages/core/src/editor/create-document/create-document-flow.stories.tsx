import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { CreateDocumentPopover } from '#editor/sidebar/document-tree/create-document-popover.jsx'

import { CreateDocumentFrame } from './create-document-frame.story-fixtures.js'
import { createSite, createSpy } from './site.story-fixtures.js'

/**
 * Creating a document in two steps: name, location, slug and what it starts
 * from, then the properties of its type.
 */
const meta = preview.meta({
  title: 'Editor/CreateDocument',
  component: CreateDocumentPopover,
  parameters: { layout: 'centered' },
  beforeEach({ msw }) {
    createSpy.mockClear()
    msw.use(...createSite())
  },
  render: () => (
    <CreateDocumentFrame>
      {(onCreated) => <CreateDocumentPopover onCreated={onCreated} />}
    </CreateDocumentFrame>
  ),
})

async function openForm(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  const body = within(canvasElement.ownerDocument.body)
  await userEvent.click(canvas.getByRole('button', { name: 'Create document' }))
  const dialog = await body.findByRole('dialog', { name: 'New document' })
  const details = await within(dialog).findByRole('region', {
    name: 'New document',
  })
  const propertiesPage = { name: 'Landing page properties' }
  return {
    canvas,
    body,
    details: within(details),
    detailsHeight: () => details.offsetHeight,
    properties: async () =>
      within(await within(dialog).findByRole('region', propertiesPage)),
    propertiesGone: () =>
      waitFor(() =>
        expect(within(dialog).queryByRole('region', propertiesPage)).toBeNull(),
      ),
  }
}

type Page = ReturnType<typeof within>

/** Waits until the slug says `message`, with a mark named `mark`. */
const slugSays = (details: Page, message: string | RegExp, mark = 'Notice') =>
  waitFor(() => {
    expect(
      details.getByRole('textbox', { name: 'Slug' }),
    ).toHaveAccessibleDescription(message)
    expect(details.getByRole('button', { name: mark })).toBeVisible()
  })

const nameIt = async (details: Page, name: string) =>
  userEvent.type(await details.findByRole('textbox', { name: 'Name' }), name)

const press = (page: Page, name: string) =>
  userEvent.click(page.getByRole('button', { name }))

async function startFrom(details: Page, body: Page, name: string) {
  const [trigger] = details.getAllByRole('button', { name: /Start from/u })
  await userEvent.click(trigger!)
  await userEvent.type(
    await body.findByRole('combobox', { name: /search/iu }),
    name,
  )
  await userEvent.click(await body.findByRole('treeitem', { name }))
}

/** Goes from the details to the properties a template brings. */
async function openWinterCampaign(canvasElement: HTMLElement) {
  const { canvas, body, details, properties } = await openForm(canvasElement)
  await nameIt(details, 'Winter')
  await startFrom(details, body, 'Winter campaign')
  await waitFor(() =>
    expect(details.getByRole('button', { name: 'Next' })).toBeEnabled(),
  )
  await press(details, 'Next')
  const page = await properties()
  await expect(await page.findByRole('textbox', { name: 'Title' })).toHaveValue(
    'Winter sale',
  )
  return { canvas, page }
}

/** The name makes the slug, which says its address and whether it is free; the type's properties follow on the next page. */
export const WithProperties = meta.story({
  play: async ({ canvasElement }) => {
    const { canvas, details, detailsHeight, properties } =
      await openForm(canvasElement)
    await slugSays(details, '/')
    const height = detailsHeight()
    await nameIt(details, 'Summer sale')
    await slugSays(details, '/summer-sale')
    await expect(detailsHeight()).toBe(height)
    await press(details, 'Next')

    const page = await properties()
    const title = await page.findByRole('textbox', { name: 'Title' })
    await waitFor(() => expect(title).toHaveFocus())
    await userEvent.type(title, 'Summer')
    await press(page, 'Create')

    await canvas.findByText('Created row-summer-sale')
    await expect(createSpy).toHaveBeenCalledWith({
      name: 'Summer sale',
      slug: 'summer-sale',
      parentId: null,
      type: 'landing',
      properties: { title: 'Summer' },
      fields: ['title', 'teaser'],
    })
  },
})

/** A slug in use names its holder and its path, and holds the first page. */
export const SlugInUse = meta.story({
  play: async ({ canvasElement }) => {
    const { details, detailsHeight } = await openForm(canvasElement)
    await slugSays(details, '/')
    const height = detailsHeight()
    await nameIt(details, 'About')
    await slugSays(details, '“About us” already uses /about', 'Error message')
    await expect(detailsHeight()).toBe(height)
    await press(details, 'Next')

    const slug = details.getByRole('textbox', { name: 'Slug' })
    await waitFor(() => expect(slug).toHaveFocus())
    await expect(slug).toBeInvalid()
    await expect(createSpy).not.toHaveBeenCalled()
  },
})

/** The reason a slug cannot be used shows while the slug has the focus. */
export const InvalidSlug = meta.story({
  play: async ({ canvasElement }) => {
    const { body, details, detailsHeight } = await openForm(canvasElement)
    await slugSays(details, '/')
    const height = detailsHeight()
    await userEvent.type(details.getByRole('textbox', { name: 'Slug' }), 'No!')
    await waitFor(() =>
      expect(body.getByText(/^Slugs may only contain/u)).toBeVisible(),
    )
    await expect(detailsHeight()).toBe(height)
  },
})

/** A slug taken between the check and the creation leads back to the first page; what was typed stays. */
export const SlugTakenMeanwhile = meta.story({
  beforeEach({ msw }) {
    msw.use(...createSite({ taken: 'news' }))
  },
  play: async ({ canvasElement }) => {
    const { canvas, details, properties, propertiesGone } =
      await openForm(canvasElement)
    await nameIt(details, 'News')
    await press(details, 'Next')
    const page = await properties()
    await userEvent.type(
      await page.findByRole('textbox', { name: 'Title' }),
      'All news',
    )
    await press(page, 'Create')

    const slug = await details.findByRole('textbox', { name: 'Slug' })
    await waitFor(() => expect(slug).toHaveFocus())
    await expect(slug).toBeInvalid()
    await slugSays(
      details,
      '“Someone else” already uses /news',
      'Error message',
    )

    await userEvent.clear(slug)
    await userEvent.type(slug, 'latest')
    await propertiesGone()
    await press(details, 'Next')
    const again = await properties()
    await expect(
      await again.findByRole('textbox', { name: 'Title' }),
    ).toHaveValue('All news')
    await press(again, 'Create')
    await canvas.findByText('Created row-latest')
  },
})

/** A creation that fails says so on its page, and Create tries again with what was typed. */
export const CreationFails = meta.story({
  beforeEach({ msw }) {
    msw.use(...createSite({ failures: 1 }))
  },
  play: async ({ canvasElement }) => {
    const { canvas, details, properties } = await openForm(canvasElement)
    await nameIt(details, 'Contact')
    await press(details, 'Next')
    const page = await properties()
    await userEvent.type(
      await page.findByRole('textbox', { name: 'Title' }),
      'Contact',
    )
    await press(page, 'Create')
    await page.findByText(/^Could not create/u)
    await waitFor(() =>
      expect(page.getByRole('button', { name: 'Create' })).toBeEnabled(),
    )

    await press(page, 'Create')
    await canvas.findByText('Created row-contact')
  },
})

/** A template brings its own values, to change or clear before the page exists. */
export const FromTemplate = meta.story({
  play: async ({ canvasElement }) => {
    const { canvas, page } = await openWinterCampaign(canvasElement)
    await userEvent.clear(page.getByRole('textbox', { name: 'Teaser' }))
    await press(page, 'Create')

    await canvas.findByText('Created row-winter')
    const input = createSpy.mock.calls[0]![0]
    await expect(input).toMatchObject({
      templateId: 'template-winter',
      properties: { title: 'Winter sale' },
      fields: ['title', 'teaser'],
    })
    await expect(input).not.toHaveProperty('type')
    await expect(input.properties).not.toHaveProperty('teaser')
  },
})

/** Next asks again for a template's values that did not arrive, so its properties are never skipped. */
export const TemplateLoadsLate = meta.story({
  beforeEach({ msw }) {
    msw.use(...createSite({ draftFailures: 1 }))
  },
  play: async ({ canvasElement }) => {
    await openWinterCampaign(canvasElement)
    await expect(createSpy).not.toHaveBeenCalled()
  },
})

/** A type without properties is created from the first page. */
export const WithoutProperties = meta.story({
  play: async ({ canvasElement }) => {
    const { canvas, body, details } = await openForm(canvasElement)
    await nameIt(details, 'Imprint')
    await startFrom(details, body, 'Plain page')
    await press(details, 'Create')

    await canvas.findByText('Created row-imprint')
    await expect(createSpy).toHaveBeenCalledWith({
      name: 'Imprint',
      slug: 'imprint',
      parentId: null,
      type: 'plain',
    })
  },
})

/** The location and what the document starts from are picked in dropdowns on top of the form; Escape closes only the dropdown. */
export const PickersAreDropdowns = meta.story({
  play: async ({ canvasElement }) => {
    const { body, details } = await openForm(canvasElement)
    const closesAlone = async (name: RegExp) => {
      const field = await details.findByRole('button', { name })
      await userEvent.click(field)
      await waitFor(() => expect(body.getByRole('tree')).toBeVisible())
      await expect(details.getByRole('textbox', { name: 'Name' })).toBeVisible()

      await userEvent.keyboard('{Escape}')
      await waitFor(() => expect(body.queryByRole('tree')).toBeNull())
      await waitFor(() => expect(field).toHaveFocus())
    }
    await closesAlone(/Location/u)
    await closesAlone(/Start from/u)
    await expect(details.getByRole('textbox', { name: 'Name' })).toBeVisible()
  },
})

import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { defineComponent, field } from '#schema'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'

import { JsonForm } from '../json-form.js'

const meta = preview.meta({
  title: 'UI/Form/JSONForm/Pages',
  component: JsonForm,
  parameters: { layout: 'padded' },
  args: { title: 'Teaser list', popoverPosition: 'left', onChange: fn() },
  decorators: [
    (Story) => (
      <div style={{ width: 300, marginInlineStart: 'auto' }}>
        <Story />
      </div>
    ),
  ],
})

const TONES = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
]

const link = field.object(
  {
    label: field.string({ label: 'Label' }).min(2),
    url: field.string({ label: 'Address' }),
    newTab: field.boolean({ label: 'Open in a new tab' }).optional(),
  },
  { label: 'Link' },
)

const styling = Object.fromEntries(
  ['Heading', 'Text', 'Picture', 'Button', 'Frame'].flatMap((part) => [
    [`${part}Tone`, field.enum({ label: `${part} tone`, options: TONES })],
    [`${part}Color`, field.color({ label: `${part} color` }).optional()],
    [`${part}Size`, field.number({ label: `${part} size` }).optional()],
    [`${part}Shown`, field.boolean({ label: `Show ${part}` }).optional()],
  ]),
)

const form = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'teaserList',
    props: field.object({
      heading: field.string({ label: 'Heading' }),
      teasers: field.array(
        field.object({
          title: field.string({ label: 'Title' }).min(2),
          text: field.richtext({ label: 'Text' }),
          links: field.array(link, { label: 'Links' }),
          styling: field.object(styling, { label: 'Styling' }),
        }),
        { label: 'Teasers' },
      ),
    }),
  }),
)

const paragraph = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
})

const teaser = (title: string, links: number) => ({
  title,
  text: paragraph(`About ${title}`),
  links: Array.from({ length: links }, (_, index) => ({
    label: `Link ${index + 1}`,
    url: `/${title.toLowerCase()}/${index + 1}`,
  })),
  styling: {},
})

const args = {
  schema: form.jsonSchema,
  uiSchema: form.uiSchema,
  validator: form.validator,
  formData: {
    heading: 'What we do',
    teasers: [teaser('Design', 60), teaser('Code', 2)],
  },
}

const bodyOf = (canvasElement: HTMLElement) =>
  within(canvasElement.ownerDocument.body)

/** Waits until the page called `name` shows and rests. */
async function pageThatShows(canvasElement: HTMLElement, name: string) {
  const page = await bodyOf(canvasElement).findByRole('region', { name })
  await waitFor(() => {
    expect(page).not.toHaveAttribute('inert')
    expect(page.getAnimations()).toHaveLength(0)
  })
  return page
}

const open = async (scope: HTMLElement, name: string) =>
  userEvent.click(await within(scope).findByRole('button', { name }))

/** Any change validates the form. */
const validate = async (canvasElement: HTMLElement) =>
  userEvent.type(
    await within(canvasElement).findByRole('textbox', { name: 'Heading' }),
    '!',
  )

async function clickError(
  canvasElement: HTMLElement,
  from: HTMLElement,
  fieldId: string,
) {
  await userEvent.click(
    await within(from).findByRole('button', { name: 'Errors' }),
  )
  const list = await bodyOf(canvasElement).findByRole('list', {
    name: 'Form errors',
  })
  await userEvent.click(
    list.querySelector<HTMLElement>(`[data-error-field$="${fieldId}"]`)!,
  )
}

const focusIsOn = (canvasElement: HTMLElement, fieldId: string) =>
  waitFor(() =>
    expect(canvasElement.ownerDocument.activeElement?.id).toMatch(
      new RegExp(`${fieldId}$`, 'u'),
    ),
  )

/** Three levels of nested fields in one popover: each opens as a page on the one before. */
export const NestedPages = meta.story({
  args,
  play: async ({ canvasElement }) => {
    await open(canvasElement, 'Teasers-1')
    const first = await pageThatShows(canvasElement, 'Teasers-1')
    await open(first, 'Links')
    const links = await pageThatShows(canvasElement, 'Links')
    await expect(first).toHaveAttribute('inert')

    await open(links, 'Links-2')
    const second = await pageThatShows(canvasElement, 'Links-2')
    await expect(
      within(second).getByRole('textbox', { name: 'Label' }),
    ).toHaveFocus()
    await expect(bodyOf(canvasElement).getAllByRole('dialog')).toHaveLength(1)

    await userEvent.click(
      within(second).getByRole('button', { name: 'Back to Links' }),
    )
    await pageThatShows(canvasElement, 'Links')
    await waitFor(() => expect(second).not.toBeInTheDocument())
    await expect(
      within(links).getByRole('button', { name: 'Links-2' }),
    ).toHaveFocus()
  },
})

const design = teaser('Design', 60)
design.links[47]!.label = 'L'

const WITH_ERRORS = {
  ...args,
  formData: { heading: 'What we do', teasers: [design, teaser('Code', 2)] },
}

/** An error three levels down, far below in a long list, opens its page in one move and focuses the field. */
export const ErrorInANestedPage = meta.story({
  args: WITH_ERRORS,
  play: async ({ canvasElement }) => {
    await validate(canvasElement)
    const shown: string[] = []
    const observer = new MutationObserver((records) => {
      for (const { target } of records) {
        const page = target as HTMLElement
        if (page.dataset['position'] === 'current') shown.push(page.ariaLabel!)
      }
    })
    observer.observe(canvasElement.ownerDocument.body, {
      attributeFilter: ['data-position'],
      subtree: true,
    })
    await clickError(canvasElement, canvasElement, '_teasers_0_links_47_label')
    await pageThatShows(canvasElement, 'Links-48')
    await focusIsOn(canvasElement, '_teasers_0_links_47_label')
    observer.disconnect()
    await expect(shown).toEqual(['Links-48'])
  },
})

/** The errors of a page lead to a field on a page below, closing what covers it. */
export const ErrorOnAPageBelow = meta.story({
  args: {
    ...WITH_ERRORS,
    formData: {
      heading: 'What we do',
      teasers: [{ ...teaser('Code', 2), title: 'C' }],
    },
  },
  play: async ({ canvasElement }) => {
    await validate(canvasElement)
    await open(canvasElement, 'Teasers-1')
    const first = await pageThatShows(canvasElement, 'Teasers-1')
    await open(first, 'Links')
    const links = await pageThatShows(canvasElement, 'Links')
    await open(links, 'Links-1')
    const nested = await pageThatShows(canvasElement, 'Links-1')

    await clickError(canvasElement, nested, '_teasers_0_title')
    await pageThatShows(canvasElement, 'Teasers-1')
    await focusIsOn(canvasElement, '_teasers_0_title')
    await waitFor(() => expect(links).not.toBeInTheDocument())
  },
})

/** An error in another entry closes this popover and opens the entry's own. */
export const ErrorInAnotherEntry = meta.story({
  args: WITH_ERRORS,
  play: async ({ canvasElement }) => {
    await validate(canvasElement)
    await open(canvasElement, 'Teasers-2')
    const other = await pageThatShows(canvasElement, 'Teasers-2')

    await clickError(canvasElement, other, '_teasers_0_links_47_label')
    await pageThatShows(canvasElement, 'Links-48')
    await focusIsOn(canvasElement, '_teasers_0_links_47_label')
    await waitFor(() => expect(other).not.toBeInTheDocument())
  },
})

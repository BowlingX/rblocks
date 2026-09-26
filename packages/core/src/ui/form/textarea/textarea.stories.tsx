import { expect, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { CopyButton } from '#ui/copy-button'
import { Field } from '#ui/form/field'

import { Textarea } from './textarea.js'

/** Multi-line text in the same chrome as `Input`. */
const meta = preview.meta({
  title: 'UI/Form/Textarea',
  component: Textarea,
  parameters: { layout: 'padded' },
  args: { 'aria-label': 'Notes', placeholder: 'Write something…' },
})

export const Default = meta.story({
  play: async ({ canvasElement }) => {
    const textarea = within(canvasElement).getByRole('textbox', {
      name: 'Notes',
    })
    await userEvent.type(textarea, 'first line{enter}second line')
    await expect(textarea).toHaveValue('first line\nsecond line')
  },
})

/** Grows with its content, from three lines up to twelve, then scrolls. */
export const Autogrow = meta.story({
  play: async ({ canvasElement }) => {
    const textarea = within(canvasElement).getByRole('textbox', {
      name: 'Notes',
    })
    const initial = textarea.getBoundingClientRect().height
    await userEvent.type(textarea, 'one{enter}two{enter}three{enter}four')
    const grown = textarea.getBoundingClientRect().height
    await expect(grown).toBeGreaterThan(initial)

    await userEvent.type(textarea, '{enter}more'.repeat(20))
    const capped = textarea.getBoundingClientRect().height
    await expect(textarea.scrollHeight).toBeGreaterThan(capped)
  },
})

/** Monospaced, for pasted keys or JSON. */
export const Mono = meta.story({
  args: { mono: true, defaultValue: '{ "keys": [] }' },
})

const KEYS =
  '{\n  "keys": [\n    { "kty": "EC", "crv": "P-256", "x": "…", "y": "…" }\n  ]\n}'

/** A copy button in the top corner, clear of the text. */
export const WithCopy = meta.story({
  args: {
    mono: true,
    readOnly: true,
    value: KEYS,
    endAction: <CopyButton value={KEYS} />,
  },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('button', { name: 'Copy' }),
    ).toBeVisible()
  },
})

export const Disabled = meta.story({
  args: { disabled: true, defaultValue: 'Read only for now' },
})

/** Labelled by a `Field`. */
export const InField = meta.story({
  args: { 'aria-label': undefined },
  render: (args) => (
    <Field name="notes" label="Notes" multiline>
      <Textarea {...args} />
    </Field>
  ),
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('textbox', { name: 'Notes' }),
    ).toBeInTheDocument()
  },
})

/** An errored field marks the textarea invalid and keeps its text clear of the error icon. */
export const InFieldWithError = meta.story({
  args: {
    'aria-label': undefined,
    mono: true,
    defaultValue:
      '{ "keys": [ { "kty": "EC", "crv": "P-256", "x": "…", "y": "…" } ] }',
  },
  render: (args) => (
    <Field name="jwks" label="Public keys" error="Not valid JSON." multiline>
      <Textarea {...args} />
    </Field>
  ),
  play: async ({ canvasElement }) => {
    const textarea = within(canvasElement).getByRole('textbox', {
      name: 'Public keys',
    })
    await expect(textarea).toHaveAttribute('aria-invalid', 'true')
  },
})

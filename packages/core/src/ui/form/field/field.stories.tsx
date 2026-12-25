import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { Input } from '#ui/form/input'
import { OtpInput } from '#ui/form/otp-field'
import { Select } from '#ui/form/select'

import { Field } from './field.js'

const meta = preview.meta({
  component: Field,
  title: 'UI/Form/Field',
})

export const Simple = meta.story({
  args: {
    label: 'Field Label',
    controlProps: {
      placeholder: 'Field Placeholder',
    },
  },
})

export const InputWithChildren = meta.story({
  args: {
    name: 'my-name',
    label: 'Field Label',
    children: <Input placeholder="My placeholder" />,
  },
})

export const AsSelect = meta.story({
  args: {
    name: 'my-name',
    label: 'Field Label',
    children: (
      <Select
        required
        options={[
          { value: null, label: 'Please select' },
          { label: 'hello', value: 'world' },
        ]}
        placeholder="My placeholder"
      />
    ),
  },
})

/**
 * Label placed above the control via `labelPosition="top"` — useful for wide
 * controls like OTP inputs where a side label leaves too little room.
 */
export const LabelOnTop = meta.story({
  args: {
    name: 'code',
    label: 'Authenticator code',
    labelPosition: 'top',
    children: <OtpInput length={6} />,
  },
})

/**
 * The mark at the control's end says something about the value; its tooltip
 * opens with the focus.
 */
export const WithInfo = meta.story({
  args: {
    label: 'Slug',
    info: { message: '/summer-sale' },
  },
})

/** `success` shows a check mark. */
export const WithSuccess = meta.story({
  args: {
    label: 'Slug',
    info: { message: '/summer-sale', status: 'success' },
  },
  play: async ({ canvas, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const slug = canvas.getByRole('textbox', { name: 'Slug' })
    await expect(slug).toHaveAccessibleDescription('/summer-sale')
    await expect(body.getByText('/summer-sale')).not.toBeVisible()
    await userEvent.click(slug)
    await waitFor(() => expect(body.getByText('/summer-sale')).toBeVisible())
    await userEvent.tab()
    await waitFor(() =>
      expect(body.getByText('/summer-sale')).not.toBeVisible(),
    )
  },
})

/** The error takes the info's place. */
export const WithInfoAndError = meta.story({
  args: {
    label: 'Slug',
    info: { message: '/about', status: 'success' },
    error: '“About us” already uses /about',
  },
})

/** The end of a long value stays clear of the mark. */
export const WithInfoAndLongValue = meta.story({
  args: {
    label: 'Slug',
    controlProps: { defaultValue: 'everything-about-the-summer-sale-of-2027' },
    info: {
      message: '/everything-about-the-summer-sale-of-2027',
      status: 'success',
    },
  },
})

/**
 * Top label combined with a controlled error: the error icon sits inline
 * next to the control group.
 */
export const LabelOnTopWithError = meta.story({
  args: {
    name: 'code',
    label: 'Authenticator code',
    labelPosition: 'top',
    error: 'That code didn’t work. Please try again.',
    children: <OtpInput length={6} />,
  },
})

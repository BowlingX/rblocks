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

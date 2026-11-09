import { useState } from 'react'

import { expect, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { Field } from '#ui/form/field'

import { Slider, type SliderProps } from './slider.js'

type HostProps = Omit<SliderProps, 'onValueChange' | 'onClear'>

function Host(props: HostProps) {
  const [value, setValue] = useState(props.value)
  return (
    <div style={{ width: 320 }}>
      <Field label="Opacity">
        <Slider
          {...props}
          value={value}
          onValueChange={setValue}
          onClear={() => setValue(null)}
        />
      </Field>
    </div>
  )
}

/**
 * A track between two bounds, with the value and its unit beside it.
 */
const meta = preview.meta({
  title: 'UI/Form/Slider',
  component: Slider,
})

/** Arrow keys move the value by one step. */
export const Percentage = meta.story({
  render: () => <Host value={40} min={0} max={100} step={5} unit="%" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('slider'))
    await userEvent.keyboard('{ArrowRight}')
    await expect(canvas.getByText('45')).toBeInTheDocument()
  },
})

/** An optional value starts empty, and the clear button empties it again. */
export const Clearable = meta.story({
  render: () => (
    <Host value={0.5} min={0} max={1} step={0.05} clearable placeholder="-" />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(canvas.getByText('0.50')).toBeInTheDocument()
    await userEvent.click(canvas.getByRole('button', { name: 'Clear' }))
    await expect(canvas.getByText('-')).toBeInTheDocument()
  },
})

export const ReadOnly = meta.story({
  render: () => <Host value={3} min={1} max={6} step={1} readOnly />,
})

export const Disabled = meta.story({
  render: () => <Host value={3} min={1} max={6} step={1} disabled />,
})

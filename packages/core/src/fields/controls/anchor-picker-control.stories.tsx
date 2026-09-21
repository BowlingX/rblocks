import { useState } from 'react'

import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { ANCHORS, type Anchor } from '#cms/assets/anchor.js'
import { ANCHOR_CONTROL_NAME } from '#fields/asset/control-names.js'
import { createCustomField, defineComponent, field } from '#schema'
import { Button } from '#ui/button'
import { Field } from '#ui/form/field'
import { withFormDialog } from '#ui/form/form-dialog/form-dialog.story-fixtures.jsx'
import { CustomControlProvider, JsonForm } from '#ui/form/json-form'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'
import { Panel } from '#ui/panel'

import {
  type AnchorControls,
  type AnchorPickerOptions,
  anchorControls,
} from './anchor-picker-control.js'

const AnchorPicker = anchorControls[ANCHOR_CONTROL_NAME]

const onChange = fn()
const onSubmit = fn()
const noop = () => {}

const CORNERS: AnchorPickerOptions = {
  allowed: ['nw', 'ne', 'se', 'sw'],
  inherited: 'ne',
}

function Harness({
  initial,
  options,
  readOnly,
}: {
  initial?: Anchor
  options?: AnchorPickerOptions
  readOnly?: boolean
}) {
  const [value, setValue] = useState(initial)
  return (
    <AnchorPicker
      id="anchor"
      value={value}
      onChange={(next: Anchor) => {
        onChange(next)
        setValue(next)
      }}
      onFocus={noop}
      onBlur={noop}
      options={options}
      readOnly={readOnly}
    />
  )
}

/** The `anchor()` field control: a 3x3 grid of radios for a compass position, used for the watermark position. */
const meta = preview.meta({
  title: 'Fields/Anchor',
  parameters: { layout: 'padded' },
  beforeEach: () => {
    onChange.mockClear()
    onSubmit.mockClear()
  },
})

export const Default = meta.story({
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const topLeft = canvas.getByRole('radio', { name: 'Top left' })
    await userEvent.click(topLeft)
    await expect(topLeft).toBeChecked()
    await expect(onChange).toHaveBeenLastCalledWith('nw')

    await userEvent.click(topLeft)
    await expect(topLeft).not.toBeChecked()
    await expect(onChange.mock.lastCall).toEqual([undefined])
  },
})

/** Arrow keys move in the pressed direction and cross the empty centre; Home and End jump to the first and last position. */
export const KeyboardNavigation = meta.story({
  render: () => <Harness initial="n" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.tab()
    await expect(canvas.getByRole('radio', { name: 'Top' })).toHaveFocus()

    await userEvent.keyboard('{ArrowDown}')
    await expect(canvas.getByRole('radio', { name: 'Bottom' })).toHaveFocus()
    await userEvent.keyboard('{ArrowRight}')
    await expect(
      canvas.getByRole('radio', { name: 'Bottom right' }),
    ).toHaveFocus()
    await userEvent.keyboard('{ArrowUp}')
    await expect(canvas.getByRole('radio', { name: 'Right' })).toHaveFocus()
    await userEvent.keyboard('{ArrowLeft}')
    await expect(canvas.getByRole('radio', { name: 'Left' })).toHaveFocus()
    await userEvent.keyboard('{Home}')
    await expect(canvas.getByRole('radio', { name: 'Top left' })).toHaveFocus()
    await userEvent.keyboard('{End}')
    await expect(
      canvas.getByRole('radio', { name: 'Bottom right' }),
    ).toHaveFocus()

    await userEvent.keyboard(' ')
    await expect(onChange).toHaveBeenLastCalledWith('se')
  },
})

/** Only the corners may be chosen. The muted dot marks the position in effect while none is chosen; arrow keys skip the disabled cells. */
export const RestrictedWithInherited = meta.story({
  render: () => <Harness options={CORNERS} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const topRight = canvas.getByRole('radio', { name: 'Top right' })
    await expect(topRight).toBeEnabled()
    await expect(topRight).not.toBeChecked()
    await expect(topRight).toHaveAttribute('data-inherited')
    await expect(canvas.getByRole('radio', { name: 'Top' })).toBeDisabled()

    await userEvent.tab()
    await expect(topRight).toHaveFocus()
    await userEvent.keyboard('{ArrowLeft}')
    await expect(canvas.getByRole('radio', { name: 'Top left' })).toHaveFocus()
    await userEvent.keyboard('{ArrowDown}')
    const bottomLeft = canvas.getByRole('radio', { name: 'Bottom left' })
    await expect(bottomLeft).toHaveFocus()

    await userEvent.keyboard('{Enter}')
    await expect(bottomLeft).toBeChecked()
    await expect(topRight).not.toHaveAttribute('data-inherited')
    await expect(onChange).toHaveBeenLastCalledWith('sw')
  },
})

/** Inside a form field the grid keeps its own size and leaves the rest of the row empty. */
export const InFormField = meta.story({
  render: () => (
    <Field label="Watermark position" controlId="anchor" labelPosition="side">
      <Harness initial="nw" />
    </Field>
  ),
  play: async ({ canvasElement }) => {
    const grid = within(canvasElement).getByRole('radiogroup')
    await expect(grid.offsetWidth).toBeLessThan(120)
  },
})

const requiredForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'requiredAnchor',
    props: field.object({
      position: createCustomField<AnchorControls>()(
        field.enum({ options: ANCHORS }),
        { label: 'Position', control: { name: ANCHOR_CONTROL_NAME } },
      ),
    }),
  }),
)

/** Shown in the dialog frame forms use. A required position blocks the submit, moves focus into the grid and shows the field error until one is chosen. */
export const Required = meta.story({
  decorators: [withFormDialog],
  render: () => (
    <CustomControlProvider controls={anchorControls}>
      <JsonForm
        title="Watermark"
        schema={requiredForm.jsonSchema}
        uiSchema={requiredForm.uiSchema}
        validator={requiredForm.validator}
        onSubmit={onSubmit}
      >
        <Panel.Footer>
          <Button type="submit" variant="primary" size="sm">
            Save
          </Button>
        </Panel.Footer>
      </JsonForm>
    </CustomControlProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.ownerDocument.body)
    const save = canvas.getByRole('button', { name: 'Save' })
    await userEvent.click(save)

    await waitFor(() =>
      expect(canvas.getByRole('radio', { name: 'Top left' })).toHaveFocus(),
    )
    await expect(
      canvas.getByRole('button', { name: 'Error message' }),
    ).toBeInTheDocument()
    await expect(onSubmit).not.toHaveBeenCalled()

    await userEvent.click(canvas.getByRole('radio', { name: 'Bottom right' }))
    await userEvent.click(save)
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce())
    await expect(onSubmit.mock.lastCall?.[0]).toMatchObject({
      formData: { position: 'se' },
    })
    await expect(
      canvas.queryByRole('button', { name: 'Error message' }),
    ).not.toBeInTheDocument()
  },
})

export const ReadOnly = meta.story({
  render: () => <Harness initial="se" readOnly />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const radios = canvas.getAllByRole<HTMLButtonElement>('radio')
    await expect(radios.every((radio) => radio.disabled)).toBe(true)
    await expect(
      canvas.getByRole('radio', { name: 'Bottom right' }),
    ).toBeChecked()
  },
})

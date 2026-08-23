import { expect, fireEvent, fn, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { dateTimeLocalInputToIso } from '#utils/format-datetime.js'

import * as Preview from './namespace.js'

const changeSpy = fn()

/**
 * Pins the preview to a simulated moment so scheduled variants of embedded
 * symbols can be inspected; clearing returns to the real time.
 */
const meta = preview.meta({
  title: 'UI/Preview/DateSimulation',
  component: Preview.MenuDateSimulation,
  parameters: { layout: 'centered' },
})

export const Empty = meta.story({
  args: {
    value: null,
    onChange: changeSpy,
  },
  play: async ({ canvasElement }) => {
    changeSpy.mockClear()
    const canvas = within(canvasElement)
    const input = canvas.getByLabelText('Simulated date')

    expect(
      canvas.queryByRole('button', { name: 'Clear simulated date' }),
    ).toBeNull()

    await fireEvent.change(input, { target: { value: '2031-01-15T12:00' } })
    expect(changeSpy).not.toHaveBeenCalled()

    await fireEvent.focusOut(input)
    expect(changeSpy).toHaveBeenCalledWith(
      dateTimeLocalInputToIso('2031-01-15T12:00'),
    )
  },
})

export const Active = meta.story({
  args: {
    value: '2031-01-15T12:00:00.000Z',
    onChange: changeSpy,
  },
  play: async ({ canvasElement }) => {
    changeSpy.mockClear()
    const canvas = within(canvasElement)

    await userEvent.click(
      canvas.getByRole('button', { name: 'Clear simulated date' }),
    )
    expect(changeSpy).toHaveBeenCalledWith(null)
  },
})

import { expect, fn, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'

import * as Preview from './namespace.js'

const selectSpy = fn()

const items = [
  { id: 'baseline', label: 'Baseline', schedule: 'Always active' },
  {
    id: 'christmas',
    label: 'Christmas',
    schedule: 'Dec 1, 2031, 12:00 AM – Jan 6, 2032, 12:00 AM',
    activeAtDate: true,
  },
]

/**
 * Variant menu for preview mode: each entry shows its schedule window and an
 * Active badge marks the variant that serves at the simulated date. Hidden
 * while the document has only one variant.
 */
const meta = preview.meta({
  title: 'UI/Preview/VariantSelection',
  component: Preview.MenuVariantSelection,
  parameters: { layout: 'centered' },
})

export const Default = meta.story({
  args: {
    items,
    value: 'baseline',
    onSelect: selectSpy,
  },
  play: async ({ canvasElement }) => {
    selectSpy.mockClear()
    const canvas = within(canvasElement)
    const body = within(document.body)

    await userEvent.click(
      canvas.getByRole('button', { name: 'Variant: Baseline' }),
    )
    const christmas = await body.findByRole('menuitem', { name: /Christmas/u })
    expect(christmas).toHaveTextContent('Dec 1, 2031')
    expect(christmas).toHaveTextContent('Active')

    const baseline = body.getByRole('menuitem', { name: /Baseline/u })
    expect(baseline).toHaveTextContent('Selected')

    await userEvent.click(christmas)
    expect(selectSpy).toHaveBeenCalledWith('christmas')
  },
})

export const SingleVariantHidden = meta.story({
  args: {
    items: items.slice(0, 1),
    value: 'baseline',
    onSelect: selectSpy,
  },
  play: async ({ canvasElement }) => {
    expect(within(canvasElement).queryByRole('button')).toBeNull()
  },
})

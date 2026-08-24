import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'

import * as Preview from './namespace.js'

const sourceSpy = fn()
const selectSpy = fn()
const dateSpy = fn()

const items = [
  { id: 'baseline', label: 'Baseline', schedule: 'Always active' },
  {
    id: 'christmas',
    label: 'Christmas',
    schedule: 'Dec 1, 2031, 12:00 AM – Jan 6, 2032, 12:00 AM',
  },
]

/** Preview simulation controls: Draft/Live source, simulated date and variant selection. */
const meta = preview.meta({
  title: 'UI/Preview/MenuSimulation',
  component: Preview.MenuSimulation,
  parameters: { layout: 'centered' },
  args: {
    source: 'draft' as const,
    onSourceChange: sourceSpy,
    items,
    variantId: 'baseline',
    resolvedVariantId: null,
    servingVariantId: 'baseline',
    onSelectVariant: selectSpy,
    date: null,
    onDateChange: dateSpy,
  },
})

export const Default = meta.story({
  play: async ({ canvasElement }) => {
    sourceSpy.mockClear()
    selectSpy.mockClear()
    const canvas = within(canvasElement)
    const body = within(document.body)

    await userEvent.click(
      canvas.getByRole('button', { name: /Preview settings/u }),
    )
    const variantSelect = await body.findByRole('combobox')
    expect(variantSelect).toHaveTextContent('Baseline')
    expect(body.getByText('Live currently serves Baseline')).toBeInTheDocument()

    await userEvent.click(variantSelect)
    const christmas = await body.findByRole('option', { name: /Christmas/u })
    expect(christmas).toHaveTextContent('Dec 1, 2031')
    await userEvent.click(christmas)
    expect(selectSpy).toHaveBeenCalledWith('christmas')

    await userEvent.click(body.getByRole('radio', { name: 'Live' }))
    expect(sourceSpy).toHaveBeenCalledWith('live')
  },
})

export const LockedByDate = meta.story({
  args: {
    resolvedVariantId: 'christmas',
    date: '2031-12-24T12:00:00.000Z',
    items: [items[0]!, { ...items[1]!, activeAtDate: true }],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)

    await userEvent.click(
      canvas.getByRole('button', { name: /Preview settings/u }),
    )
    const variantSelect = await body.findByRole('combobox')
    expect(variantSelect).toHaveTextContent('Christmas')
    expect(variantSelect).toHaveAttribute('data-disabled')
    await waitFor(() => {
      expect(
        body.getByText(
          'The simulated date determines the rendered variant: Christmas',
        ),
      ).toBeVisible()
    })
  },
})

export const Live = meta.story({
  args: {
    source: 'live' as const,
    resolvedVariantId: 'baseline',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)

    const trigger = canvas.getByRole('button', { name: /Preview settings/u })
    expect(trigger).toHaveTextContent('Live')
    await userEvent.click(trigger)
    const variantSelect = await body.findByRole('combobox')
    expect(variantSelect).toHaveTextContent('Baseline')
    expect(variantSelect).toHaveAttribute('data-disabled')
    await waitFor(() => {
      expect(
        body.getByText(
          'The live version determines the rendered variant: Baseline',
        ),
      ).toBeVisible()
    })
  },
})

export const SingleVariant = meta.story({
  args: {
    items: items.slice(0, 1),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)

    await userEvent.click(
      canvas.getByRole('button', { name: /Preview settings/u }),
    )
    await body.findByRole('radio', { name: 'Draft' })
    expect(body.queryByRole('combobox')).toBeNull()
    await waitFor(() => {
      expect(body.getByLabelText('Simulated date')).toBeVisible()
    })
  },
})

import { useState } from 'react'

import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'

import type { PreviewSimulationSettings } from './preview-simulation-form.js'

import * as Preview from './namespace.js'

const changeSpy = fn()

const items = [
  { id: 'baseline', label: 'Baseline', schedule: 'Always active' },
  {
    id: 'christmas',
    label: 'Christmas',
    schedule: 'Dec 1, 2031, 12:00 AM – Jan 6, 2032, 12:00 AM',
  },
]

async function openSettings(canvasElement: HTMLElement) {
  await userEvent.click(
    within(canvasElement).getByRole('button', { name: /Preview settings/u }),
  )
  return within(canvasElement.ownerDocument.body)
}

/** Preview simulation controls: Draft/Live source, simulated date and variant selection. */
const meta = preview.meta({
  title: 'UI/Preview/MenuSimulation',
  component: Preview.MenuSimulation,
  parameters: { layout: 'centered' },
  args: {
    source: 'draft' as const,
    onChange: changeSpy,
    items,
    variantId: 'baseline',
    resolvedVariantId: null,
    servingVariantId: 'baseline',
    date: null,
  },
})

export const Default = meta.story({
  play: async ({ canvasElement }) => {
    changeSpy.mockClear()
    const body = await openSettings(canvasElement)
    const variantSelect = await body.findByRole('combobox', { name: 'Variant' })
    expect(variantSelect).toHaveTextContent('Baseline')
    expect(body.getByText('Live currently serves Baseline')).toBeInTheDocument()

    await userEvent.click(variantSelect)
    const christmas = await body.findByRole('option', { name: /Christmas/u })
    expect(christmas).toHaveTextContent('Dec 1, 2031')
    await userEvent.click(christmas)
    expect(changeSpy).toHaveBeenCalledWith({
      source: 'draft',
      variantId: 'christmas',
      at: null,
    })

    await userEvent.click(body.getByRole('radio', { name: 'Live' }))
    expect(changeSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ source: 'live' }),
    )
  },
})

export const LockedByDate = meta.story({
  args: {
    resolvedVariantId: 'christmas',
    date: '2031-12-24T12:00:00.000Z',
    items: [items[0]!, { ...items[1]!, activeAtDate: true }],
  },
  play: async ({ canvasElement }) => {
    const body = await openSettings(canvasElement)
    await body.findByLabelText('Simulated date and time')
    expect(body.queryByRole('combobox', { name: 'Variant' })).toBeNull()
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
    expect(
      await body.findByRole('combobox', { name: 'Selection' }),
    ).toHaveTextContent('Auto')
    expect(body.queryByRole('combobox', { name: 'Variant' })).toBeNull()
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
    const body = await openSettings(canvasElement)
    await body.findByRole('radio', { name: 'Draft' })
    expect(body.getByRole('combobox', { name: 'Variant' })).toHaveTextContent(
      'Baseline',
    )
  },
})

function SourceSwitchDemo() {
  const [settings, setSettings] = useState<PreviewSimulationSettings>({
    source: 'draft',
    at: null,
    variantId: 'baseline',
  })
  return (
    <Preview.MenuSimulation
      source={settings.source}
      date={settings.at}
      variantId={settings.variantId}
      onChange={setSettings}
      items={items}
      servingVariantId="baseline"
      resolvedVariantId="baseline"
    />
  )
}

/** Both sources reserve the optional date/variant row, keeping the popover dimensions stable. */
export const StableSourceSwitch = meta.story({
  render: () => <SourceSwitchDemo />,
  play: async ({ canvasElement }) => {
    const body = await openSettings(canvasElement)
    const dialog = await body.findByRole('dialog', { name: 'Preview settings' })
    await body.findByRole('combobox', { name: 'Variant' })
    await waitFor(() => expect(getComputedStyle(dialog).opacity).toBe('1'))
    const { width, height } = dialog.getBoundingClientRect()
    await userEvent.click(body.getByRole('radio', { name: 'Live' }))
    await waitFor(() =>
      expect(body.queryByRole('combobox', { name: 'Variant' })).toBeNull(),
    )
    expect(dialog.getBoundingClientRect().width).toBeCloseTo(width, 0)
    expect(dialog.getBoundingClientRect().height).toBeCloseTo(height, 0)
    await userEvent.click(body.getByRole('radio', { name: 'Draft' }))
    await body.findByRole('combobox', { name: 'Variant' })
    expect(dialog.getBoundingClientRect().height).toBeCloseTo(height, 0)
  },
})

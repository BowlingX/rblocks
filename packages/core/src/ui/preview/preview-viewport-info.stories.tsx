import { expect, fn, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'

import * as Preview from './namespace.js'

const playSpy = fn()

/**
 * Viewport label above a canvas frame; as space shrinks the width drops first,
 * then the play button, while the name always stays and truncates.
 */
const meta = preview.meta({
  title: 'UI/Preview/ViewportInfo',
  component: Preview.ViewportInfo,
  parameters: { layout: 'centered' },
})

function sized(inlineSize: number, presetId: 'desktop' | 'mobile') {
  return (
    <div style={{ inlineSize }}>
      <Preview.ViewportInfo
        presetId={presetId}
        width={presetId === 'desktop' ? 1440 : 375}
        onPlay={playSpy}
      />
    </div>
  )
}

export const Full = meta.story({
  render: () => sized(480, 'desktop'),
  play: async ({ canvasElement }) => {
    playSpy.mockClear()
    const canvas = within(canvasElement)
    expect(canvas.getByText('Desktop')).toBeVisible()
    expect(canvas.getByText('1440')).toBeVisible()
    const play = canvas.getByRole('button', {
      name: 'Preview Desktop viewport',
    })
    await userEvent.click(play)
    expect(playSpy).toHaveBeenCalledOnce()
  },
})

export const NameAndWidth = meta.story({
  render: () => sized(150, 'mobile'),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.queryByRole('button')).toBeNull()
    expect(canvas.getByText('Mobile')).toBeVisible()
    expect(canvas.getByText('375')).toBeVisible()
  },
})

/** The last control stays on a frame too narrow for the others. */
export const NarrowWithAction = meta.story({
  render: () => (
    <div style={{ inlineSize: 110 }}>
      <Preview.ViewportInfo
        presetId="mobile"
        width={375}
        onPlay={playSpy}
        suffix={<button type="button">Suffix</button>}
        action={<button type="button">+</button>}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const bar = canvasElement.querySelector('div > div')!
    const action = canvas.getByRole('button', { name: '+' })
    expect(action.getBoundingClientRect().right).toBeLessThanOrEqual(
      bar.getBoundingClientRect().right,
    )
    expect(canvas.queryByRole('button', { name: 'Suffix' })).toBeNull()
    expect(canvas.getByText('375')).toBeVisible()
  },
})

export const NameOnly = meta.story({
  render: () => sized(70, 'mobile'),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByText('Mobile')).toBeVisible()
    expect(canvas.getByText('375')).not.toBeVisible()
  },
})

export const TruncatedName = meta.story({
  render: () => sized(32, 'mobile'),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(
      canvas.queryByRole('button', { name: 'Preview Mobile viewport' }),
    ).toBeNull()
    const name = canvas.getByText('Mobile')
    expect(name).toBeVisible()
    expect(name.scrollWidth).toBeGreaterThan(name.clientWidth)
  },
})

export const WithoutPlay = meta.story({
  render: () => (
    <div style={{ inlineSize: 480 }}>
      <Preview.ViewportInfo presetId="desktop" width={1024} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.queryByRole('button')).toBeNull()
    expect(canvas.getByText('Desktop')).toBeVisible()
  },
})

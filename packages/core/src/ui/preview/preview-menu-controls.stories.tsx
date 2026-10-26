import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { waitForFocusWithin } from '#ui/__fixtures__/wait-for-focus.js'

import { Root } from './preview-context.js'
import {
  MenuControls,
  type PreviewMenuControlsProps,
} from './preview-menu-controls.js'
import { createPreviewStore } from './preview-store.js'

const store = createPreviewStore()
const onBack = fn()
const sitePreview = { onOpenDraft: fn(), onOpenLive: fn() }

const meta = preview.meta({
  title: 'UI/Preview/MenuControls',
  component: MenuControls,
  args: { onBack, sitePreview },
  beforeEach: () => {
    store.setState({ fullscreen: false, frameKey: 0 })
    onBack.mockClear()
    sitePreview.onOpenDraft.mockClear()
    sitePreview.onOpenLive.mockClear()
  },
  decorators: [
    (Story) => (
      <Root store={store}>
        <Story />
      </Root>
    ),
  ],
})

export const Expanded = meta.story({
  render: (args) => (
    <div style={{ container: 'blocks-topbar / inline-size', width: 1100 }}>
      <MenuControls {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.queryByRole('button', { name: 'More actions' })).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: 'Back' }))
    expect(onBack).toHaveBeenCalledOnce()
    await userEvent.click(
      canvas.getByRole('button', { name: 'Reload preview' }),
    )
    expect(store.getState().frameKey).toBe(1)
    await userEvent.click(
      canvas.getByRole('button', { name: 'Toggle fullscreen' }),
    )
    await waitFor(() => expect(store.getState().fullscreen).toBe(true))
    await userEvent.click(
      canvas.getByRole('button', { name: 'Open site preview' }),
    )
    await userEvent.click(
      await within(document.body).findByRole('menuitem', {
        name: 'Open draft',
      }),
    )
    expect(sitePreview.onOpenDraft).toHaveBeenCalledOnce()
  },
})

const compactRender = (args: PreviewMenuControlsProps) => (
  <div style={{ container: 'blocks-topbar / inline-size', width: 480 }}>
    <MenuControls {...args} />
  </div>
)

async function chooseSitePreview(
  trigger: HTMLElement,
  label: 'Open draft' | 'Open live',
) {
  const body = within(document.body)
  trigger.focus()
  await userEvent.keyboard('{ArrowDown}')
  await waitForFocusWithin(await body.findByRole('menu'))
  await userEvent.keyboard('{End}{ArrowRight}')
  const item = await body.findByRole('menuitem', { name: label })
  await waitForFocusWithin(item.closest('[role="menu"]')!)
  await userEvent.keyboard(
    label === 'Open live' ? '{End}{Enter}' : '{Home}{Enter}',
  )
}

export const Compact = meta.story({
  render: compactRender,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(document.body)
    const trigger = canvas.getByRole('button', { name: 'More actions' })
    expect(canvas.queryByRole('button', { name: 'Back' })).toBeNull()
    expect(
      canvas.queryByRole('button', { name: 'Open site preview' }),
    ).toBeNull()

    await userEvent.click(trigger)
    await userEvent.click(await body.findByRole('menuitem', { name: 'Back' }))
    expect(onBack).toHaveBeenCalledOnce()
    await userEvent.click(trigger)
    await userEvent.click(
      await body.findByRole('menuitem', { name: 'Reload preview' }),
    )
    expect(store.getState().frameKey).toBe(1)
    await userEvent.click(trigger)
    await userEvent.click(
      await body.findByRole('menuitem', { name: 'Toggle fullscreen' }),
    )
    await waitFor(() => expect(store.getState().fullscreen).toBe(true))
    await userEvent.click(trigger)
    await userEvent.click(
      await body.findByRole('menuitem', { name: 'Toggle fullscreen' }),
    )
    await waitFor(() => expect(store.getState().fullscreen).toBe(false))

    // Keyboard navigation reaches both submenu actions without duplicate calls.
    await chooseSitePreview(trigger, 'Open draft')
    await chooseSitePreview(trigger, 'Open live')
    expect(sitePreview.onOpenDraft).toHaveBeenCalledOnce()
    expect(sitePreview.onOpenLive).toHaveBeenCalledOnce()
  },
})

export const Pending = meta.story({
  args: { sitePreview: { ...sitePreview, disabled: true } },
  render: compactRender,
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'More actions' }),
    )
    const body = within(document.body)
    expect(
      await body.findByRole('menuitem', { name: 'Preview' }),
    ).toHaveAttribute('aria-disabled', 'true')
    expect(
      body.getByRole('menuitem', { name: 'Reload preview' }),
    ).not.toHaveAttribute('aria-disabled', 'true')
  },
})

export const WithoutSitePreview = meta.story({
  args: { sitePreview: null, onBack: undefined },
  render: compactRender,
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'More actions' }),
    )
    const body = within(document.body)
    await body.findByRole('menuitem', { name: 'Reload preview' })
    expect(body.queryByRole('menuitem', { name: 'Preview' })).toBeNull()
    expect(body.queryByRole('menuitem', { name: 'Back' })).toBeNull()
  },
})

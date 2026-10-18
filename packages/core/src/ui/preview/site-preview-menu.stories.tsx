import { expect, fn, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'

import {
  SitePreviewMenu,
  type SitePreviewMenuProps,
} from './site-preview-menu.js'

const defaultArgs: SitePreviewMenuProps = {
  onOpenDraft: fn(),
  onOpenLive: fn(),
}
const meta = preview.meta({
  title: 'UI/Preview/SitePreviewMenu',
  component: SitePreviewMenu,
  args: defaultArgs,
})

export const Default = meta.story({
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    const trigger = canvas.getByRole('button', { name: 'Open site preview' })
    await userEvent.click(trigger)
    await userEvent.click(
      await body.findByRole('menuitem', { name: 'Open draft' }),
    )
    expect(args.onOpenDraft).toHaveBeenCalledOnce()
    expect(args.onOpenLive).not.toHaveBeenCalled()
    trigger.focus()
    await userEvent.keyboard('{ArrowDown}')
    await body.findByRole('menuitem', { name: 'Open live' })
    await userEvent.keyboard('{End}{Enter}')
    expect(args.onOpenLive).toHaveBeenCalledOnce()
  },
})

export const Disabled = meta.story({ args: { disabled: true } })

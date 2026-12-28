import { expect, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'

import { FrameList } from './frame-list.js'

/** The canvas's breakpoints as Preferences list them. */
const meta = preview.meta({
  title: 'App/Settings/FrameList',
  component: FrameList,
  parameters: { layout: 'centered' },
  beforeEach: () => () => localStorage.clear(),
})

export const Default = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const names = () =>
      canvas.getAllByRole('listitem').map((item) => item.textContent)
    expect(names()).toEqual(['Desktop', 'Mobile'].map(expect.stringContaining))
    expect(
      canvas.queryByRole('button', { name: 'Reset to default' }),
    ).toBeNull()

    await userEvent.click(canvas.getByRole('button', { name: 'Add Tablet' }))
    await waitFor(() => expect(names()).toHaveLength(3))
    await userEvent.click(
      canvas.getByRole('button', { name: 'Remove Desktop' }),
    )
    await userEvent.click(canvas.getByRole('button', { name: 'Remove Tablet' }))
    await waitFor(() => expect(names()).toHaveLength(1))
    expect(canvas.queryByRole('button', { name: /^Remove /u })).toBeNull()

    await userEvent.click(
      canvas.getByRole('button', { name: 'Add breakpoint' }),
    )
    await userEvent.click(
      await within(document.body).findByRole('menuitem', { name: 'Tablet' }),
    )
    await waitFor(() => expect(names()).toHaveLength(2))
    await userEvent.click(
      canvas.getByRole('button', { name: 'Reset to default' }),
    )
    await waitFor(() =>
      expect(names()).toEqual(
        ['Desktop', 'Mobile'].map(expect.stringContaining),
      ),
    )
  },
})

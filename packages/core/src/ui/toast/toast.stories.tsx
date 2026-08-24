import { expect, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { Button } from '#ui/button'

import { Toast, Toaster, useToast } from './index.js'

/**
 * Notification toasts built on Base UI Toast. Mount a `Toast.Provider` with a
 * `Toaster` once (e.g. at the app root) and trigger notifications anywhere
 * via the `useToast()` manager.
 */
const meta = preview.meta({
  title: 'UI/Toast',
  component: Toaster,
  parameters: {
    layout: 'padded',
  },
  decorators: [
    (Story) => (
      <Toast.Provider>
        <Story />
        <Toaster />
      </Toast.Provider>
    ),
  ],
})

function AddToastButton({
  label,
  type,
}: {
  label: string
  type?: 'success' | 'error' | 'info'
}) {
  const toast = useToast()
  return (
    <Button
      onClick={() =>
        toast.add({
          title: label,
          description: 'Something happened that you should know about.',
          type,
        })
      }
    >
      {label}
    </Button>
  )
}

/**
 * Default toast with title and description.
 */
export const Default = meta.story({
  render: () => <AddToastButton label="Show toast" />,
})

/**
 * Success, error, and info variants, styled via the toast `type`. Info is used
 * for low-key notices such as redirecting away from a removed document.
 */
export const Types = meta.story({
  render: () => (
    <div style={{ display: 'flex', gap: 8 }}>
      <AddToastButton label="Success" type="success" />
      <AddToastButton label="Error" type="error" />
      <AddToastButton label="Info" type="info" />
    </div>
  ),
})

/**
 * A persistent toast (`timeout: 0`) with an action button supplied via
 * `actionProps`, as used by the editor's update prompt.
 */
export const WithAction = meta.story({
  render: function WithActionStory() {
    const toast = useToast()
    return (
      <Button
        onClick={() =>
          toast.add({
            title: 'Update available',
            description: 'A new version of the editor is ready to use.',
            timeout: 0,
            actionProps: { children: 'Reload' },
          })
        }
      >
        Show update toast
      </Button>
    )
  },
})

/**
 * Multiple toasts stack in the viewport.
 */
export const Stacking = meta.story({
  render: function StackingStory() {
    const toast = useToast()
    return (
      <Button
        onClick={() => {
          toast.add({ title: 'First toast' })
          toast.add({ title: 'Second toast' })
          toast.add({ title: 'Third toast' })
        }}
      >
        Show three toasts
      </Button>
    )
  },
})

/**
 * Adding a toast with an existing `id` updates it in place; the mounted toast
 * pulses on every update instead of stacking a duplicate.
 */
export const Deduplicated = meta.story({
  render: function DeduplicatedStory() {
    const toast = useToast()
    return (
      <Button
        onClick={() =>
          toast.add({
            id: 'deduplicated',
            title: 'Navigation blocked',
            description: 'Links do not navigate inside the preview.',
            type: 'info',
          })
        }
      >
        Show once more
      </Button>
    )
  },
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button')
    await userEvent.click(button)
    await userEvent.click(button)

    const roots = await within(document.body).findAllByRole('dialog', {
      name: 'Navigation blocked',
    })
    expect(roots).toHaveLength(1)
    expect(roots[0]!.className).toMatch(/pulse/u)
  },
})

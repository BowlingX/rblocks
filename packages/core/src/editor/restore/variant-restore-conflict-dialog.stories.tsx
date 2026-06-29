import { expect, fn, screen, userEvent, waitFor } from 'storybook/test'

import preview from '#.storybook/preview'

import {
  type VariantRestoreResult,
  VariantRestoreConflictDialog,
} from './variant-restore-conflict-dialog.js'

const variantOptions = [
  { value: 'v-default', label: 'Default' },
  { value: 'v-campaign', label: 'Campaign A' },
]

const resolved = async (): Promise<VariantRestoreResult> => ({ ok: true })

const meta = preview.meta({
  title: 'Editor / Restore / VariantRestoreConflictDialog',
  component: VariantRestoreConflictDialog,
  parameters: { layout: 'centered' },
  args: {
    conflict: {
      historyId: crypto.randomUUID(),
      message:
        'The variant for this version was deleted — choose a variant to restore its content into.',
    },
    variantOptions,
    onResolve: fn(resolved),
    onCancel: fn(),
  },
})

export const Default = meta.story({
  play: async ({ args }) => {
    expect(await screen.findByText(/was deleted/iu)).toBeInTheDocument()
    expect(screen.getByText('Restore into variant')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Restore' }))
    await waitFor(() =>
      expect(args.onResolve).toHaveBeenCalledWith('v-default'),
    )
  },
})

export const FailedResolveKeepsDialogOpen = meta.story({
  args: {
    onResolve: fn(
      async (): Promise<VariantRestoreResult> => ({
        ok: false,
        message: 'That variant could not be used.',
      }),
    ),
  },
  play: async ({ args }) => {
    await userEvent.click(
      await screen.findByRole('button', { name: 'Restore' }),
    )
    await waitFor(() =>
      expect(args.onResolve).toHaveBeenCalledWith('v-default'),
    )
    expect(
      await screen.findByRole('button', { name: 'Cancel' }),
    ).toBeInTheDocument()
  },
})

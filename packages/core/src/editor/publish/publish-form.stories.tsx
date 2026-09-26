import type { Meta, StoryObj } from '@storybook/react-vite'

import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import type { OpsSelection, PublishOp, PublishSummary } from '#cms/publish'

import { PublishForm } from './publish-form.js'

const op = (overrides: Partial<PublishOp>): PublishOp =>
  ({
    rowId: crypto.randomUUID(),
    tree: 'document',
    operation: 'publish_content',
    targetId: crypto.randomUUID(),
    status: 'pending',
    errorReason: null,
    createdAt: new Date(0).toISOString(),
    createdByUser: {
      __typename: 'UserProfile',
      name: 'Ada Lovelace',
      image: null,
      kind: 'user',
    },
    documentSource: null,
    symbolSource: null,
    __typename: 'PublishOperationPublishContent',
    ...overrides,
  }) as PublishOp

const draft = (
  ops: PublishOp[],
  pendingCount = ops.length,
): PublishSummary => ({
  rowId: 'pub-1',
  status: 'draft',
  comment: null,
  submittedAt: null,
  appliedAt: null,
  errorReason: null,
  ops,
  pendingCount,
})

const meta = {
  title: 'Editor / Publish / PublishForm',
  component: PublishForm,
  parameters: { layout: 'centered' },
  args: {
    loading: false,
    submitting: false,
    error: null,
    latestFailed: null,
    onSubmitNow: fn(
      async (_comment: string | null, _selection: OpsSelection) => true,
    ),
    onClose: fn(),
  },
} satisfies Meta<typeof PublishForm>

export default meta

type Story = StoryObj<typeof meta>

async function selectRowsAndSubmit(
  canvasElement: HTMLElement,
  onSubmitNow: typeof meta.args.onSubmitNow,
  options: { deselectIndex?: number; expected: OpsSelection },
) {
  const canvas = within(canvasElement)
  const rowCheckboxes = await canvas.findAllByRole('checkbox', {
    name: 'Select row',
  })
  if (options.deselectIndex !== undefined)
    await userEvent.click(rowCheckboxes[options.deselectIndex]!)

  await userEvent.click(canvas.getByRole('button', { name: 'Publish now' }))
  await waitFor(() => expect(onSubmitNow).toHaveBeenCalled())
  const [, selection] = onSubmitNow.mock.calls[0]!
  expect(selection).toEqual(options.expected)
  return rowCheckboxes
}

const slugCollisionFailure = {
  rowId: crypto.randomUUID(),
  errorReason: 'Slug already in use',
}

const deleteOp = () =>
  op({
    operation: 'delete',
    __typename: 'PublishOperationDelete',
    deletedNode: {
      __typename: 'PublishedTree',
      rowId: crypto.randomUUID(),
      nodeType: 'document',
      name: 'Winter Campaign Landing',
      slug: 'winter-campaign',
      slugPath: 'campaigns/winter-campaign',
      documentId: crypto.randomUUID(),
    },
  } as Partial<PublishOp>)

async function expectFailedBanner(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  expect(await canvas.findByText(/last publish failed/iu)).toBeInTheDocument()
  return canvas
}

export const Empty: Story = {
  args: {
    draft: draft([]),
  },
}

export const Loading: Story = {
  args: {
    draft: null,
    loading: true,
  },
}

export const WithPendingOps: Story = {
  args: {
    draft: draft([
      op({ operation: 'add' }),
      op({ operation: 'rename_slug' }),
      op({ operation: 'publish_content' }),
      op({ operation: 'move' }),
    ]),
  },
  play: async ({ args, canvasElement }) => {
    const rowCheckboxes = await selectRowsAndSubmit(
      canvasElement,
      args.onSubmitNow,
      { expected: { opIds: null, excludeOpIds: null } },
    )
    expect(rowCheckboxes).toHaveLength(4)
    for (const checkbox of rowCheckboxes) expect(checkbox).toBeChecked()
  },
}

/** Restore is offered for deletes only, so without one the grid has no actions column. */
export const NoDeleteOps: Story = {
  args: {
    draft: draft([op({ operation: 'publish_content' })]),
    onRestoreDelete: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Republished content')
    expect(canvas.queryByRole('columnheader', { name: 'Actions' })).toBeNull()
  },
}

const partialOps = [
  op({ operation: 'add' }),
  op({ operation: 'rename_slug' }),
  op({ operation: 'move' }),
]

/** Unticking a row submits every other pending op, loaded or not, by excluding it. */
export const PartialSelection: Story = {
  args: {
    draft: draft(partialOps),
  },
  play: async ({ args, canvasElement }) => {
    const rowCheckboxes = await selectRowsAndSubmit(
      canvasElement,
      args.onSubmitNow,
      {
        deselectIndex: 0,
        expected: { opIds: null, excludeOpIds: [partialOps[0]!.rowId] },
      },
    )
    expect(rowCheckboxes[0]).not.toBeChecked()
    const selectAll = within(canvasElement).getByRole('checkbox', {
      name: 'Select all rows',
    })
    expect(selectAll).toBePartiallyChecked()
  },
}

export const SelectNoneDisablesSubmit: Story = {
  args: {
    draft: draft([op({ operation: 'add' }), op({ operation: 'move' })]),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)

    const selectAll = await canvas.findByRole('checkbox', {
      name: 'Select all rows',
    })
    expect(selectAll).toBeChecked()
    await userEvent.click(selectAll)

    const rowCheckboxes = canvas.getAllByRole('checkbox', {
      name: 'Select row',
    })
    for (const checkbox of rowCheckboxes) expect(checkbox).not.toBeChecked()

    expect(canvas.getByRole('button', { name: 'Publish now' })).toBeDisabled()
    expect(args.onSubmitNow).not.toHaveBeenCalled()
  },
}

/** With more pending ops than loaded, unticking every loaded row selects none, not the unloaded rest. */
export const SelectNoneWithUnloadedOps: Story = {
  args: {
    draft: draft([op({ operation: 'add' }), op({ operation: 'move' })], 120),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('checkbox', { name: 'Select all rows' }),
    )

    expect(canvas.getByRole('button', { name: 'Publish now' })).toBeDisabled()
    expect(args.onSubmitNow).not.toHaveBeenCalled()
  },
}

export const WithSubmitError: Story = {
  args: {
    draft: draft([op({ operation: 'publish_content' })]),
    error: 'Publishing failed. Try again.',
  },
}

export const Submitting: Story = {
  args: {
    draft: draft([op({}), op({ operation: 'rename_slug' })]),
    submitting: true,
  },
}

export const FailedBanner: Story = {
  args: {
    draft: draft([]),
    latestFailed: slugCollisionFailure,
  },
  play: async ({ canvasElement }) => {
    const canvas = await expectFailedBanner(canvasElement)
    expect(canvas.getByText('Slug already in use')).toBeInTheDocument()
    // Terminal failure: no cancel / abort / dismiss / publish affordance.
    expect(
      canvas.queryByRole('button', { name: /cancel|abort|dismiss|publish/iu }),
    ).toBeNull()
  },
}

export const FailedBannerWithPendingOps: Story = {
  args: {
    draft: draft([op({ operation: 'add' }), op({ operation: 'move' })]),
    latestFailed: slugCollisionFailure,
  },
  play: async ({ canvasElement }) => {
    const canvas = await expectFailedBanner(canvasElement)
    expect(
      canvas.getByRole('button', { name: 'Publish now' }),
    ).toBeInTheDocument()
  },
}

export const WithDeletedOp: Story = {
  args: {
    draft: draft([deleteOp()]),
  },
}

export const ReadOnly: Story = {
  args: {
    draft: draft([op({ operation: 'publish_content' }), deleteOp()]),
    readOnly: true,
    onRestoreDelete: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByRole('button', { name: 'Actions' })
    expect(canvas.queryAllByRole('checkbox')).toHaveLength(0)
    expect(canvas.queryByRole('button', { name: 'Publish now' })).toBeNull()
    expect(canvas.queryByRole('textbox')).toBeNull()
  },
}

export const RestoreDeletedOp: Story = {
  args: {
    draft: draft([deleteOp()]),
    onRestoreDelete: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Actions' }),
    )
    await userEvent.click(
      await body.findByRole('menuitem', { name: 'Restore' }),
    )
    await waitFor(() => expect(args.onRestoreDelete).toHaveBeenCalled())
  },
}

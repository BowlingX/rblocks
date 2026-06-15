import type { Meta, StoryObj } from '@storybook/react-vite'

import type { PublishOp, PublishSummary } from '#cms/publish'

import { PublishForm } from './publish-form.js'

const noop = async () => true

const op = (overrides: Partial<PublishOp>): PublishOp =>
  ({
    rowId: crypto.randomUUID(),
    tree: 'document',
    operation: 'publish_content',
    targetId: crypto.randomUUID(),
    status: 'pending',
    errorReason: null,
    createdAt: new Date(0).toISOString(),
    documentSource: null,
    symbolSource: null,
    __typename: 'PublishOperationPublishContent',
    ...overrides,
  }) as PublishOp

const draft = (ops: PublishOp[]): PublishSummary => ({
  rowId: 'pub-1',
  status: 'draft',
  comment: null,
  submittedAt: null,
  appliedAt: null,
  errorReason: null,
  ops,
})

const meta = {
  title: 'Editor / Publish / PublishForm',
  component: PublishForm,
  parameters: { layout: 'centered' },
  args: {
    loading: false,
    submitting: false,
    error: null,
    onSubmitNow: noop,
    onClose: () => {},
  },
} satisfies Meta<typeof PublishForm>

export default meta

type Story = StoryObj<typeof meta>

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
}

export const WithFailedOp: Story = {
  args: {
    draft: draft([
      op({ operation: 'publish_content' }),
      op({
        operation: 'rename_slug',
        status: 'failed',
        errorReason: 'Slug already in use',
      }),
    ]),
    error: 'One operation failed. Fix it and try again.',
  },
}

export const Submitting: Story = {
  args: {
    draft: draft([op({}), op({ operation: 'rename_slug' })]),
    submitting: true,
  },
}

export const WithDeletedOp: Story = {
  args: {
    draft: draft([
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
      } as Partial<PublishOp>),
    ]),
  },
}

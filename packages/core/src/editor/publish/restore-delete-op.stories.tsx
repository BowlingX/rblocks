import { ApolloProvider } from '@apollo/client/react'
import { HttpResponse } from 'msw'
import { expect, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { createStoryApolloClient } from '#cms/apollo/apollo.story-fixtures.js'
import { mockRestoreDeletedTreeNodeMutationBlocks } from '#cms/static/__mocks__/msw.js'
import { RestoreConflictDialog } from '#editor/restore'
import { Button } from '#ui/button'
import { Dialog } from '#ui/dialog'
import { Toast } from '#ui/toast'

import type { TreeDeleteOp } from './publish-op-format.js'

import { deleteOp } from './publish.story-fixtures.js'
import { useRestoreDeleteOp } from './use-restore-delete-op.js'

const client = createStoryApolloClient()

const DELETE_OP = deleteOp() as TreeDeleteOp

function RestoreDeleteOpHost() {
  const { onRestoreDelete, confirmDialog, conflictDialog } =
    useRestoreDeleteOp()
  return (
    <>
      <Button onClick={() => onRestoreDelete(DELETE_OP)}>
        Restore Winter Campaign Landing
      </Button>
      <Dialog.Confirm {...confirmDialog} />
      <RestoreConflictDialog {...conflictDialog} />
    </>
  )
}

/** Restoring a pending delete from the publish dialog asks for what the restore needs, as the trash does. */
const meta = preview.meta({
  title: 'Editor / Publish / RestoreDeleteOp',
  component: RestoreDeleteOpHost,
  parameters: { layout: 'centered' },
  decorators: [
    (Story) => (
      <ApolloProvider client={client}>
        <Toast.Provider>
          <Story />
        </Toast.Provider>
      </ApolloProvider>
    ),
  ],
})

const restoreFails = (code: string, message: string) =>
  mockRestoreDeletedTreeNodeMutationBlocks(() =>
    HttpResponse.json({ errors: [{ message, extensions: { code } }] }),
  )

async function confirmRestore(canvasElement: HTMLElement) {
  const body = within(canvasElement.ownerDocument.body)
  await userEvent.click(
    body.getByRole('button', { name: 'Restore Winter Campaign Landing' }),
  )
  const confirm = await body.findByRole('alertdialog', {
    name: 'Restore Winter Campaign Landing?',
  })
  await userEvent.click(
    within(confirm).getByRole('button', { name: 'Restore' }),
  )
  return body
}

/** The parent is gone: pick a new location. */
export const ParentGone = meta.story({
  beforeEach({ msw }) {
    msw.use(
      restoreFails(
        'RESTORE_PARENT_MISSING',
        'The original location no longer exists.',
      ),
    )
  },
  play: async ({ canvasElement }) => {
    const body = await confirmRestore(canvasElement)
    await expect(
      await body.findByRole('dialog', { name: 'Choose a location' }),
    ).toBeInTheDocument()
  },
})

/** The slug is taken: pick a new one. */
export const SlugTaken = meta.story({
  beforeEach({ msw }) {
    msw.use(restoreFails('SLUG_CONFLICT', 'The slug is already taken.'))
  },
  play: async ({ canvasElement }) => {
    const body = await confirmRestore(canvasElement)
    await expect(
      await body.findByPlaceholderText('unique-slug'),
    ).toBeInTheDocument()
  },
})

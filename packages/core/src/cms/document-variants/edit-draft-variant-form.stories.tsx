import { HttpResponse } from 'msw/http'
import {
  expect,
  fireEvent,
  fn,
  userEvent,
  waitFor,
  within,
} from 'storybook/test'

import type { DocumentVariantFragment } from '#gql/graphql.js'

import preview from '#.storybook/preview'
import { withFormDialog } from '#ui/form/form-dialog/form-dialog.story-fixtures.jsx'

import { mockUpdateDocumentVariantSettingsMutationBlocks } from '../static/__mocks__/msw.js'
import { EditDraftVariantForm } from './edit-draft-variant-form.js'
import { emptyDocumentVariantsHandler } from './variant-form-mocks.story-fixtures.js'
import {
  STORY_DOCUMENT_ID,
  VariantFormStoryFrame,
} from './variant-form.story-fixtures.js'

const draftVariant: DocumentVariantFragment = {
  __typename: 'DocumentVariant',
  rowId: '4f5b9d68-0000-4000-8000-000000000002',
  documentId: STORY_DOCUMENT_ID,
  displayName: 'Campaign',
  startAt: '2026-12-01T12:00:00.000Z',
  endAt: null,
  orderIndex: 'a1',
  status: 'draft',
}

const updateSpy = fn()

const updateHandler = mockUpdateDocumentVariantSettingsMutationBlocks(
  ({ variables }) => {
    updateSpy(variables)
    return HttpResponse.json({
      data: {
        updateDocumentVariantSettings: {
          __typename: 'UpdateDocumentVariantSettingsPayload' as const,
          result: draftVariant,
        },
      },
    })
  },
)

/**
 * Rename/reschedule form for an unpublished draft variant, shown to content
 * writers on the active-variant panel; live variants stay publisher-only.
 */
const meta = preview.meta({
  title: 'CMS/DocumentVariants/EditDraftVariantForm',
  component: EditDraftVariantForm,
  parameters: { layout: 'centered' },
  args: {
    variant: draftVariant,
  },
  beforeEach({ msw }) {
    updateSpy.mockClear()
    msw.use(updateHandler, emptyDocumentVariantsHandler)
  },
  decorators: [
    withFormDialog,
    (Story) => (
      <VariantFormStoryFrame>
        <Story />
      </VariantFormStoryFrame>
    ),
  ],
})

export const SavesRescheduledDraft = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.ownerDocument.body)
    const nameInput = canvas.getByRole('textbox', { name: 'Display name' })
    await expect(nameInput).toHaveValue('Campaign')

    await fireEvent.change(canvas.getByLabelText('Active until'), {
      target: { value: '2026-12-24T12:00' },
    })
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(updateSpy).toHaveBeenCalledTimes(1))
    const variables = updateSpy.mock.calls[0]![0]
    expect(variables.variantId).toBe(draftVariant.rowId)
    expect(variables.displayName).toBe('Campaign')
    expect(variables.clearStart).toBe(false)
    expect(variables.clearEnd).toBe(false)
    expect(variables.endAt).toContain('2026-12-24')
    expect(variables.orderIndex).toBeNull()
  },
})

export const ClearsTheWindow = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.ownerDocument.body)
    await fireEvent.change(canvas.getByLabelText('Active from'), {
      target: { value: '' },
    })
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(updateSpy).toHaveBeenCalledTimes(1))
    const variables = updateSpy.mock.calls[0]![0]
    expect(variables.clearStart).toBe(true)
    expect(variables.startAt).toBeNull()
  },
})

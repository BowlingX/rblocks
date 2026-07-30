import { HttpResponse } from 'msw'
import {
  expect,
  fireEvent,
  fn,
  userEvent,
  waitFor,
  within,
} from 'storybook/test'

import preview from '#.storybook/preview'

import { mockCreateDocumentVariantMutationBlocks } from '../static/__mocks__/msw.js'
import { AddVariantForm } from './add-variant-form.js'
import {
  STORY_DOCUMENT_ID,
  VariantFormStoryFrame,
  emptyDocumentVariantsHandler,
} from './variant-form.story-fixtures.js'

const createSpy = fn()

const createHandler = mockCreateDocumentVariantMutationBlocks(
  ({ variables }) => {
    createSpy(variables)
    return HttpResponse.json({
      data: {
        createDocumentVariant: {
          __typename: 'CreateDocumentVariantPayload' as const,
          result: {
            __typename: 'DocumentVariant' as const,
            rowId: String(variables.variantId),
            documentId: STORY_DOCUMENT_ID,
            displayName: variables.displayName,
            startAt: variables.startAt ?? null,
            endAt: variables.endAt ?? null,
            orderIndex: variables.orderIndex ?? 'a2',
            status: 'draft' as const,
          },
        },
      },
    })
  },
)

/**
 * Append-only variant creation for content writers: display name plus an
 * optional schedule window, submitted against a mocked `createDocumentVariant`.
 */
const meta = preview.meta({
  title: 'CMS/DocumentVariants/AddVariantForm',
  component: AddVariantForm,
  parameters: { layout: 'centered' },
  args: {
    documentId: STORY_DOCUMENT_ID,
    orderIndexes: ['a0', 'a1'],
  },
  beforeEach({ msw }) {
    createSpy.mockClear()
    msw.use(createHandler, emptyDocumentVariantsHandler)
  },
  decorators: [
    (Story) => (
      <VariantFormStoryFrame>
        <Story />
      </VariantFormStoryFrame>
    ),
  ],
})

async function expandForm(canvas: ReturnType<typeof within>) {
  expect(canvas.queryByRole('textbox', { name: 'Display name' })).toBeNull()
  await userEvent.click(canvas.getByRole('button', { name: 'Add variant' }))
  await canvas.findByRole('textbox', { name: 'Display name' })
}

export const SubmitsSchedule = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expandForm(canvas)
    await userEvent.type(
      canvas.getByRole('textbox', { name: 'Display name' }),
      'Christmas takeover',
    )
    await fireEvent.change(canvas.getByLabelText('Active from'), {
      target: { value: '2026-12-01T12:00' },
    })
    await fireEvent.change(canvas.getByLabelText('Active until'), {
      target: { value: '2026-12-24T12:00' },
    })
    await userEvent.click(canvas.getByRole('button', { name: 'Create' }))

    await waitFor(() => expect(createSpy).toHaveBeenCalledTimes(1))
    const variables = createSpy.mock.calls[0]![0]
    expect(variables.displayName).toBe('Christmas takeover')
    expect(variables.startAt).toContain('2026-12-01')
    expect(variables.endAt).toContain('2026-12-24')
    expect(variables.orderIndex).toBe('a2')
  },
})

export const InvertedWindowBlocked = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expandForm(canvas)
    await userEvent.type(
      canvas.getByRole('textbox', { name: 'Display name' }),
      'Backwards',
    )
    await fireEvent.change(canvas.getByLabelText('Active from'), {
      target: { value: '2026-12-24T12:00' },
    })
    await fireEvent.change(canvas.getByLabelText('Active until'), {
      target: { value: '2026-12-01T12:00' },
    })
    await userEvent.click(canvas.getByRole('button', { name: 'Create' }))

    await waitFor(() => {
      expect(canvas.getByText('Active until').closest('label')).toHaveAttribute(
        'data-invalid',
      )
    })
    expect(createSpy).not.toHaveBeenCalled()
  },
})

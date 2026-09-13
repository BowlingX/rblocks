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
import { emptyDocumentVariantsHandler } from './variant-form-mocks.story-fixtures.js'
import {
  STORY_DOCUMENT_ID,
  VariantFormStoryFrame,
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

async function submitVariant(
  canvasElement: HTMLElement,
  values: { displayName: string; activeFrom: string; activeUntil: string },
) {
  const canvas = within(canvasElement)
  expect(canvas.queryByRole('textbox', { name: 'Display name' })).toBeNull()
  await userEvent.click(canvas.getByRole('button', { name: 'Add variant' }))
  await userEvent.type(
    await canvas.findByRole('textbox', { name: 'Display name' }),
    values.displayName,
  )
  await fireEvent.change(canvas.getByLabelText('Active from'), {
    target: { value: values.activeFrom },
  })
  await fireEvent.change(canvas.getByLabelText('Active until'), {
    target: { value: values.activeUntil },
  })
  await userEvent.click(canvas.getByRole('button', { name: 'Create' }))
  return canvas
}

export const SubmitsSchedule = meta.story({
  play: async ({ canvasElement }) => {
    await submitVariant(canvasElement, {
      displayName: 'Christmas takeover',
      activeFrom: '2026-12-01T12:00',
      activeUntil: '2026-12-24T12:00',
    })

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
    const canvas = await submitVariant(canvasElement, {
      displayName: 'Backwards',
      activeFrom: '2026-12-24T12:00',
      activeUntil: '2026-12-01T12:00',
    })

    await waitFor(() => {
      expect(canvas.getByText('Active until').closest('label')).toHaveAttribute(
        'data-invalid',
      )
    })
    expect(createSpy).not.toHaveBeenCalled()
  },
})

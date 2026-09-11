import { HttpResponse } from 'msw'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import {
  ADMIN_SESSION,
  sessionHandler,
} from '#app/auth/__fixtures__/auth-story-mocks.jsx'
import {
  mockCreateMachineClientMutationBlocks,
  mockRotateClientSecretMutationBlocks,
} from '#cms/static/__mocks__/msw.js'

import {
  adminHandlers,
  storyClient as sampleClient,
} from '../__fixtures__/admin-story-mocks.js'
import {
  adminSectionDecorators,
  rowActionsButton,
} from '../__fixtures__/admin-story-providers.jsx'
import { ClientsSection } from './clients-section.js'

const createSpy = fn()
const rotateSpy = fn()

const handlers = [
  sessionHandler(ADMIN_SESSION),
  ...adminHandlers(),
  mockCreateMachineClientMutationBlocks(({ variables }) => {
    createSpy(variables.input)
    return HttpResponse.json({
      data: {
        createMachineClient: {
          __typename: 'MachineClientSecretPayload' as const,
          clientSecret: 'one-time-secret',
          client: {
            ...sampleClient({
              clientId: variables.input.clientId ?? 'generated-id',
              name: variables.input.name ?? 'Client',
            }),
          },
        },
      },
    })
  }),
  mockRotateClientSecretMutationBlocks(({ variables }) => {
    rotateSpy(variables)
    return HttpResponse.json({
      data: {
        rotateClientSecret: {
          __typename: 'MachineClientSecretPayload' as const,
          clientSecret: 'rotated-secret',
          client: sampleClient({ clientId: variables.clientId }),
        },
      },
    })
  }),
]

const meta = preview.meta({
  title: 'App/Admin/ClientsSection',
  component: ClientsSection,
  parameters: { layout: 'fullscreen' },
  beforeEach({ msw }) {
    msw.use(...handlers)
    createSpy.mockClear()
    rotateSpy.mockClear()
  },
  decorators: adminSectionDecorators,
})

/** Machine and self-registered clients with their scopes and owner. */
export const List = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Deploy hook')
    await expect(canvas.getByText('Self-registered')).toBeInTheDocument()
    await expect(canvas.getByText('Grace Editor')).toBeInTheDocument()
  },
})

/** Creating a machine client reveals the secret exactly once. */
export const CreateShowsSecretOnce = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await canvas.findByText('Deploy hook')
    await userEvent.click(
      canvas.getByRole('button', { name: 'Create machine client' }),
    )
    const dialog = await body.findByRole('dialog', {
      name: 'Create machine client',
    })
    await userEvent.type(
      within(dialog).getByLabelText('Name'),
      'Nightly export',
    )
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Create client' }),
    )
    await waitFor(() =>
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Nightly export' }),
      ),
    )
    const secret = await body.findByRole('dialog', {
      name: 'Client secret for Nightly export',
    })
    await expect(within(secret).getByLabelText('Client secret')).toHaveValue(
      'one-time-secret',
    )
    await userEvent.click(within(secret).getByRole('button', { name: 'Done' }))
    await waitFor(() =>
      expect(body.queryByLabelText('Client secret')).toBeNull(),
    )
  },
})

/** Rotating confirms first and then shows the new secret. */
export const RotateConfirm = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    const cell = await canvas.findByText('Deploy hook')
    await userEvent.click(rowActionsButton(cell.closest('tr')!))
    await userEvent.click(
      await body.findByRole('menuitem', { name: 'Rotate secret' }),
    )
    const confirm = await body.findByRole('alertdialog', {
      name: 'Rotate the secret of Deploy hook?',
    })
    await userEvent.click(
      within(confirm).getByRole('button', { name: 'Rotate secret' }),
    )
    await waitFor(() =>
      expect(rotateSpy).toHaveBeenCalledWith({ clientId: 'deploy-hook' }),
    )
    const secret = await body.findByRole('dialog', {
      name: 'Client secret for Deploy hook',
    })
    await expect(within(secret).getByLabelText('Client secret')).toHaveValue(
      'rotated-secret',
    )
    await userEvent.click(within(secret).getByRole('button', { name: 'Done' }))
    await waitFor(() =>
      expect(
        body.queryByRole('dialog', { name: 'Client secret for Deploy hook' }),
      ).toBeNull(),
    )
  },
})

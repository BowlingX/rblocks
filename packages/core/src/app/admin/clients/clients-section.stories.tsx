import { HttpResponse } from 'msw'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import {
  ADMIN_SESSION,
  sessionHandler,
} from '#app/auth/__fixtures__/auth-story-mocks.jsx'
import {
  mockCreateOauthClientMutationBlocks,
  mockRotateClientSecretMutationBlocks,
  mockUpdateOauthClientMutationBlocks,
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
const updateSpy = fn()

const handlers = [
  sessionHandler(ADMIN_SESSION),
  ...adminHandlers(),
  mockCreateOauthClientMutationBlocks(({ variables }) => {
    createSpy(variables.input)
    return HttpResponse.json({
      data: {
        createOauthClient: {
          __typename: 'OauthClientSecretPayload' as const,
          clientSecret:
            variables.input.confidential === false ? null : 'one-time-secret',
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
  mockUpdateOauthClientMutationBlocks(({ variables }) => {
    updateSpy(variables)
    return HttpResponse.json({
      data: {
        updateOauthClient: {
          __typename: 'OauthClientPayload' as const,
          client: sampleClient({
            clientId: variables.clientId,
            name: variables.input.name ?? 'Client',
          }),
        },
      },
    })
  }),
  mockRotateClientSecretMutationBlocks(({ variables }) => {
    rotateSpy(variables)
    return HttpResponse.json({
      data: {
        rotateClientSecret: {
          __typename: 'OauthClientSecretPayload' as const,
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
    updateSpy.mockClear()
  },
  decorators: adminSectionDecorators,
})

async function openCreateDialog(canvasElement: HTMLElement, name: string) {
  const canvas = within(canvasElement)
  const body = within(canvasElement.ownerDocument.body)
  await canvas.findByText('Deploy hook')
  await userEvent.click(canvas.getByRole('button', { name: 'Create client' }))
  const dialog = await body.findByRole('dialog', { name: 'Create client' })
  await userEvent.type(within(dialog).getByLabelText('Name'), name)
  return { body, dialog, form: within(dialog) }
}

async function chooseAppBranch(
  body: ReturnType<typeof within>,
  form: ReturnType<typeof within>,
  redirectUri: string,
) {
  await userEvent.click(form.getByRole('radio', { name: 'Application' }))
  const redirects = await form.findByRole('combobox', { name: 'Redirect URIs' })
  await userEvent.click(redirects)
  await userEvent.type(redirects, redirectUri)
  await userEvent.click(
    await body.findByRole('option', { name: `Add "${redirectUri}"` }),
  )
}

const submitCreate = (form: ReturnType<typeof within>) =>
  userEvent.click(form.getByRole('button', { name: 'Create client' }))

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
    const { body, form } = await openCreateDialog(
      canvasElement,
      'Nightly export',
    )
    await submitCreate(form)
    await waitFor(() =>
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({ kind: 'machine', name: 'Nightly export' }),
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

/** The app branch asks for redirect URIs and hands identity scopes to the client. */
export const CreateAppClient = meta.story({
  play: async ({ canvasElement }) => {
    const redirect = 'https://intranet.example.com/callback'
    const { body, form } = await openCreateDialog(canvasElement, 'Intranet')
    await chooseAppBranch(body, form, redirect)
    await userEvent.click(
      form.getByRole('checkbox', { name: /Confirm who you are/u }),
    )
    await submitCreate(form)

    await waitFor(() =>
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: 'app',
          name: 'Intranet',
          redirectUris: [redirect],
          scopes: ['openid'],
        }),
      ),
    )
  },
})

/** A URI that is not a URL is refused in the form, before any request. */
export const RedirectUriNotAUrl = meta.story({
  play: async ({ canvasElement }) => {
    const { body, form } = await openCreateDialog(canvasElement, 'Intranet')
    await chooseAppBranch(body, form, 'sfsd')
    await submitCreate(form)
    await waitFor(() =>
      expect(
        form.getByRole('combobox', { name: 'Redirect URIs' }),
      ).toHaveAttribute('aria-invalid', 'true'),
    )
    await body.findByText('Not a valid URL: sfsd')
    expect(createSpy).not.toHaveBeenCalled()
  },
})

/** A redirect URI the server refuses marks the tag field, not just the error list. */
export const RedirectUriRejected = meta.story({
  beforeEach({ msw }) {
    msw.use(
      mockCreateOauthClientMutationBlocks(() =>
        HttpResponse.json({
          errors: [
            {
              message: 'Invalid input',
              extensions: {
                code: 'INVALID_INPUT',
                fieldErrors: [
                  { path: 'redirectUris', message: 'Not a valid URL: nope' },
                ],
              },
            },
          ],
        }),
      ),
    )
  },
  play: async ({ canvasElement }) => {
    const { body, form } = await openCreateDialog(canvasElement, 'Intranet')
    await chooseAppBranch(body, form, 'https://intranet.example.com/callback')
    await userEvent.click(
      form.getByRole('checkbox', { name: /Confirm who you are/u }),
    )
    await submitCreate(form)
    await waitFor(() =>
      expect(
        form.getByRole('combobox', { name: 'Redirect URIs' }),
      ).toHaveAttribute('aria-invalid', 'true'),
    )
    await body.findByText('Not a valid URL: nope')
  },
})

/** Editing an app client starts from what it already has. */
export const EditAppClient = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    const cell = await canvas.findByText('Intranet')
    await userEvent.click(rowActionsButton(cell.closest('tr')!))
    await userEvent.click(await body.findByRole('menuitem', { name: 'Edit' }))

    const dialog = await body.findByRole('dialog', { name: 'Edit Intranet' })
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Save client' }),
    )
    await waitFor(() =>
      expect(updateSpy).toHaveBeenCalledWith({
        clientId: 'intranet',
        input: expect.objectContaining({
          name: 'Intranet',
          redirectUris: ['https://intranet.example.com/callback'],
          skipConsent: true,
        }),
      }),
    )
  },
})

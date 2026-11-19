import { HttpResponse } from 'msw/http'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import type { OauthClientInput } from '#gql/graphql.js'

import preview from '#.storybook/preview'
import {
  ADMIN_SESSION,
  sessionHandler,
} from '#app/auth/__fixtures__/auth-story-mocks.jsx'
import { NATIVE_APP_CLIENT_ID } from '#auth-actions'
import {
  mockCreateOauthClientMutationBlocks,
  mockRotateClientSecretMutationBlocks,
  mockUpdateOauthClientMutationBlocks,
} from '#cms/static/__mocks__/msw.js'

import {
  adminHandlers,
  storyClient as sampleClient,
  invalidInput,
} from '../__fixtures__/admin-story-mocks.js'
import {
  adminSectionDecorators,
  rowActionsButton,
} from '../__fixtures__/admin-story-providers.jsx'
import { ClientsSection } from './clients-section.js'

const createSpy = fn()
const rotateSpy = fn()
const updateSpy = fn()

function issuedSecret(input: OauthClientInput) {
  return input.confidential === false || input.jwks || input.jwksUri
    ? null
    : 'one-time-secret'
}

const handlers = [
  sessionHandler(ADMIN_SESSION),
  ...adminHandlers(),
  mockCreateOauthClientMutationBlocks(({ variables }) => {
    createSpy(variables.input)
    return HttpResponse.json({
      data: {
        createOauthClient: {
          __typename: 'OauthClientSecretPayload' as const,
          clientSecret: issuedSecret(variables.input),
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

const SESSION_HANDOFF = 'Session handoff'

async function openApplication(
  body: ReturnType<typeof within>,
  form: ReturnType<typeof within>,
) {
  await userEvent.click(form.getByRole('button', { name: 'Application' }))
  return within(await body.findByRole('dialog', { name: 'Application' }))
}

async function chooseApplicationType(
  body: ReturnType<typeof within>,
  application: ReturnType<typeof within>,
  type: string,
) {
  await userEvent.click(
    application.getByRole('combobox', { name: /^Application/u }),
  )
  await userEvent.click(await body.findByRole('option', { name: type }))
}

const submitCreate = (form: ReturnType<typeof within>) =>
  userEvent.click(form.getByRole('button', { name: 'Create client' }))

async function submitSignInClient(
  form: ReturnType<typeof within>,
  expected: Record<string, unknown>,
) {
  await userEvent.click(
    form.getByRole('checkbox', { name: /Confirm who you are/u }),
  )
  await submitCreate(form)
  await waitFor(() =>
    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'app', scopes: ['openid'], ...expected }),
    ),
  )
}

const PUBLIC_JWK = {
  kty: 'EC',
  crv: 'P-256',
  x: 'x-coordinate',
  y: 'y-coordinate',
}

const JWKS_URI = 'https://keys.example.com/jwks.json'

async function openKeySource(form: ReturnType<typeof within>) {
  const trigger = form.getByRole('button', { name: 'Authentication' })
  await userEvent.click(trigger)
  return within(trigger.ownerDocument.body)
}

async function chooseKeySource(
  form: ReturnType<typeof within>,
  source: 'JWKS' | 'URL',
) {
  const popover = await openKeySource(form)
  await userEvent.click(await popover.findByRole('radio', { name: source }))
  return popover.findByLabelText(source === 'URL' ? 'JWKS URL' : 'JWK Set')
}

async function expectKeyClientIssued(body: ReturnType<typeof within>) {
  const issued = await body.findByRole('dialog', {
    name: 'Client secret for Importer',
  })
  await expect(
    within(issued).getByText('Signs with its keys; there is no secret.'),
  ).toBeInTheDocument()
  await expect(within(issued).queryByLabelText('Client secret')).toBeNull()
}

async function createWithPastedKeys(canvasElement: HTMLElement, keys: string) {
  const dialog = await openCreateDialog(canvasElement, 'Importer')
  await userEvent.click(await chooseKeySource(dialog.form, 'JWKS'))
  await userEvent.paste(keys)
  await submitCreate(dialog.form)
  return dialog
}

/** A machine client with public keys gets no secret. */
export const CreateKeyClient = meta.story({
  play: async ({ canvasElement }) => {
    const { body } = await createWithPastedKeys(
      canvasElement,
      JSON.stringify({ keys: [PUBLIC_JWK] }),
    )
    await waitFor(() =>
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: 'machine',
          jwks: { keys: [PUBLIC_JWK] },
          jwksUri: null,
        }),
      ),
    )
    await expectKeyClientIssued(body)
  },
})

/** A machine client can name a JWKS URL instead. */
export const CreateKeyUrlClient = meta.story({
  play: async ({ canvasElement }) => {
    const { body, form } = await openCreateDialog(canvasElement, 'Importer')
    await userEvent.type(await chooseKeySource(form, 'URL'), JWKS_URI)
    await submitCreate(form)
    await waitFor(() =>
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({ jwks: null, jwksUri: JWKS_URI }),
      ),
    )
    await expectKeyClientIssued(body)
  },
})

/** Non-JSON public keys are refused before submit. */
export const CreateKeyClientInvalidJson = meta.story({
  play: async ({ canvasElement }) => {
    const { body, form } = await createWithPastedKeys(canvasElement, 'not json')
    await openKeySource(form)
    const keys = body.getByLabelText('JWK Set')
    await waitFor(() => expect(keys).toHaveAttribute('aria-invalid', 'true'))
    await userEvent.hover(
      within(keys.parentElement!).getByRole('button', {
        name: 'Error message',
      }),
    )
    await body.findByText('Not valid JSON.')
    expect(createSpy).not.toHaveBeenCalled()
  },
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

/** The app branch asks for redirect URIs; Session handoff is dropped once the app is a web app again. */
export const CreateAppClient = meta.story({
  play: async ({ canvasElement }) => {
    const redirect = 'https://intranet.example.com/callback'
    const { body, form } = await openCreateDialog(canvasElement, 'Intranet')
    await chooseAppBranch(body, form, redirect)
    const application = await openApplication(body, form)
    await expect(
      application.getByRole('switch', { name: 'Issue a client secret' }),
    ).toBeChecked()
    await chooseApplicationType(body, application, 'Native or desktop')
    await userEvent.click(
      await application.findByRole('switch', { name: SESSION_HANDOFF }),
    )
    await chooseApplicationType(body, application, 'Web')
    await expect(
      application.queryByRole('switch', { name: SESSION_HANDOFF }),
    ).toBeNull()
    await submitSignInClient(form, {
      name: 'Intranet',
      redirectUris: [redirect],
      applicationType: 'web',
      confidential: true,
    })
    await expect(createSpy.mock.calls[0]?.[0]).not.toHaveProperty(
      'sessionHandoff',
    )
  },
})

/** Session handoff shows once the application is native or desktop, and the popover reopens with every switch. */
export const CreateNativeAppClient = meta.story({
  play: async ({ canvasElement }) => {
    const redirect = 'com.example.app:/oauth/callback'
    const { body, form } = await openCreateDialog(canvasElement, 'Desktop')
    await chooseAppBranch(body, form, redirect)
    const application = await openApplication(body, form)
    await chooseApplicationType(body, application, 'Native or desktop')
    await userEvent.click(
      await application.findByRole('switch', { name: SESSION_HANDOFF }),
    )
    await userEvent.keyboard('{Escape}')
    await waitFor(() =>
      expect(body.queryByRole('dialog', { name: 'Application' })).toBeNull(),
    )
    const reopened = await openApplication(body, form)
    await expect(
      reopened.getByRole('switch', { name: 'Issue a client secret' }),
    ).toBeChecked()
    await submitSignInClient(form, {
      redirectUris: [redirect],
      applicationType: 'native',
      sessionHandoff: true,
    })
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
      mockCreateOauthClientMutationBlocks(
        invalidInput('redirectUris', 'Not a valid URL: nope'),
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

async function openEditDialog(canvasElement: HTMLElement, name: string) {
  const body = within(canvasElement.ownerDocument.body)
  const cell = await within(canvasElement).findByText(name)
  await userEvent.click(rowActionsButton(cell.closest('tr')!))
  await userEvent.click(await body.findByRole('menuitem', { name: 'Edit' }))
  return within(await body.findByRole('dialog', { name: `Edit ${name}` }))
}

/** Editing an app client starts from what it already has. */
export const EditAppClient = meta.story({
  play: async ({ canvasElement }) => {
    const form = await openEditDialog(canvasElement, 'Intranet')
    await expect(
      form.queryByRole('switch', { name: SESSION_HANDOFF }),
    ).toBeNull()
    await userEvent.click(form.getByRole('button', { name: 'Save client' }))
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
    await expect(updateSpy.mock.calls[0]?.[0].input).not.toHaveProperty(
      'sessionHandoff',
    )
  },
})

/** A native app client edits its session handoff. */
export const EditNativeAppClient = meta.story({
  play: async ({ canvasElement }) => {
    const form = await openEditDialog(canvasElement, 'rblocks Editor')
    const handoff = form.getByRole('switch', { name: SESSION_HANDOFF })
    await expect(handoff).toBeChecked()
    await userEvent.click(handoff)
    await userEvent.click(form.getByRole('button', { name: 'Save client' }))
    await waitFor(() =>
      expect(updateSpy).toHaveBeenCalledWith({
        clientId: NATIVE_APP_CLIENT_ID,
        input: expect.objectContaining({ sessionHandoff: false }),
      }),
    )
  },
})

const KEY_CLIENT_HANDLERS = adminHandlers({
  clients: () => [
    sampleClient({
      clientId: 'importer',
      name: 'Importer',
      hasSecret: false,
      tokenEndpointAuthMethod: 'private_key_jwt',
      jwks: { keys: [PUBLIC_JWK] },
    }),
  ],
})

/** Renaming a private key JWT client leaves its keys alone. */
export const EditKeyClientName = meta.story({
  beforeEach({ msw }) {
    msw.use(...KEY_CLIENT_HANDLERS)
  },
  play: async ({ canvasElement }) => {
    const form = await openEditDialog(canvasElement, 'Importer')
    await userEvent.type(form.getByLabelText('Name'), ' 2')
    await userEvent.click(form.getByRole('button', { name: 'Save client' }))
    await waitFor(() => expect(updateSpy).toHaveBeenCalled())
    await expect(updateSpy.mock.calls[0]?.[0]?.input).not.toHaveProperty('jwks')
  },
})

/** Switching a private key JWT client to a URL clears the stored set. */
export const EditKeyClientToUrl = meta.story({
  beforeEach({ msw }) {
    msw.use(...KEY_CLIENT_HANDLERS)
  },
  play: async ({ canvasElement }) => {
    const form = await openEditDialog(canvasElement, 'Importer')
    await expect(form.getByLabelText('JWK Set')).toHaveValue(
      JSON.stringify({ keys: [PUBLIC_JWK] }, null, 2),
    )
    await userEvent.click(form.getByRole('radio', { name: 'URL' }))
    await userEvent.type(await form.findByLabelText('JWKS URL'), JWKS_URI)
    await userEvent.click(form.getByRole('button', { name: 'Save client' }))
    await waitFor(() =>
      expect(updateSpy).toHaveBeenCalledWith({
        clientId: 'importer',
        input: expect.objectContaining({ jwks: null, jwksUri: JWKS_URI }),
      }),
    )
  },
})

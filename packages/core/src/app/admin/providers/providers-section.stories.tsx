import { HttpResponse } from 'msw'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import {
  ADMIN_SESSION,
  sessionHandler,
} from '#app/auth/__fixtures__/auth-story-mocks.jsx'
import {
  mockCreateIdentityProviderMutationBlocks,
  mockUpdateIdentityProviderMutationBlocks,
} from '#cms/static/__mocks__/msw.js'

import {
  adminHandlers,
  storyProvider,
} from '../__fixtures__/admin-story-mocks.js'
import {
  adminSectionDecorators,
  rowActionsButton,
} from '../__fixtures__/admin-story-providers.jsx'
import { ProvidersSection } from './providers-section.js'

const createSpy = fn()
const updateSpy = fn()

const handlers = [
  sessionHandler(ADMIN_SESSION),
  ...adminHandlers(),
  mockCreateIdentityProviderMutationBlocks(({ variables }) => {
    createSpy(variables.input)
    return HttpResponse.json({
      data: {
        createIdentityProvider: {
          __typename: 'IdentityProviderPayload' as const,
          identityProvider: storyProvider({
            rowId: variables.input.providerId,
            displayName: variables.input.displayName,
          }),
        },
      },
    })
  }),
  mockUpdateIdentityProviderMutationBlocks(({ variables }) => {
    updateSpy(variables)
    return HttpResponse.json({
      data: {
        updateIdentityProvider: {
          __typename: 'IdentityProviderPayload' as const,
          identityProvider: storyProvider({
            rowId: variables.input.providerId,
            displayName: variables.input.displayName,
          }),
        },
      },
    })
  }),
]

const meta = preview.meta({
  title: 'App/Admin/ProvidersSection',
  component: ProvidersSection,
  parameters: { layout: 'fullscreen' },
  beforeEach({ msw }) {
    msw.use(...handlers)
    createSpy.mockClear()
    updateSpy.mockClear()
  },
  decorators: adminSectionDecorators,
})

/** Providers with status, allowed domains and a role-mapping summary. */
export const List = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Google')
    await expect(canvas.getByText('Enabled')).toBeInTheDocument()
    await expect(canvas.getByText('Disabled')).toBeInTheDocument()
    await expect(canvas.getByText('example.com')).toBeInTheDocument()
    await expect(canvas.getByText('1 rule on groups')).toBeInTheDocument()
  },
})

/** The Google template fills issuer and scopes; the secret is sent once on create. */
export const CreateGoogle = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await canvas.findByText('Google')
    await userEvent.click(canvas.getByRole('button', { name: 'Add provider' }))
    const dialog = await body.findByRole('dialog', {
      name: 'Add identity provider',
    })
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'From template' }),
    )
    await userEvent.click(await body.findByRole('menuitem', { name: 'Google' }))
    await expect(within(dialog).getByLabelText('Issuer URL')).toHaveValue(
      'https://accounts.google.com',
    )
    await userEvent.type(
      within(dialog).getByLabelText('Client id'),
      'google-client-id',
    )
    await userEvent.type(within(dialog).getByLabelText('Client secret'), 'shh')
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Save provider' }),
    )
    await waitFor(() =>
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          providerId: 'google',
          issuer: 'https://accounts.google.com',
          clientId: 'google-client-id',
          clientSecret: 'shh',
          scopes: ['openid', 'email', 'profile'],
        }),
      ),
    )
    await waitFor(() =>
      expect(
        body.queryByRole('form', { name: 'Add identity provider' }),
      ).toBeNull(),
    )
  },
})

/** Editing shows the stored secret state and the callback URL; leaving the secret empty keeps it. */
export const EditKeepsSecret = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    const cell = await canvas.findByText('Google')
    await userEvent.click(rowActionsButton(cell.closest('tr')!))
    await userEvent.click(await body.findByRole('menuitem', { name: 'Edit' }))
    const dialog = await body.findByRole('dialog', { name: 'Edit Google' })
    await expect(
      within(dialog).getByDisplayValue('A secret is stored'),
    ).toBeInTheDocument()
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Endpoints' }),
    )
    await expect(
      within(dialog).getByLabelText('Callback URL to register at the provider'),
    ).toHaveValue('https://cms.example.com/api/auth/sso/callback/google')
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Save provider' }),
    )
    await waitFor(() =>
      expect(updateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'google',
          input: expect.objectContaining({ clientSecret: null }),
        }),
      ),
    )
    await waitFor(() =>
      expect(body.queryByRole('form', { name: 'Edit Google' })).toBeNull(),
    )
  },
})

/** A rejected save puts field errors on their fields and the rest above the panel. */
export const SaveFailsShowsErrors = meta.story({
  beforeEach({ msw }) {
    msw.use(
      mockCreateIdentityProviderMutationBlocks(() =>
        HttpResponse.json({
          errors: [
            {
              message: 'Invalid input',
              extensions: {
                code: 'INVALID_INPUT',
                fieldErrors: [
                  { path: 'clientId', message: 'This client id is unknown.' },
                ],
              },
            },
          ],
        }),
      ),
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await canvas.findByText('Google')
    await userEvent.click(canvas.getByRole('button', { name: 'Add provider' }))
    const dialog = await body.findByRole('dialog', {
      name: 'Add identity provider',
    })
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'From template' }),
    )
    await userEvent.click(await body.findByRole('menuitem', { name: 'Google' }))
    await userEvent.type(
      within(dialog).getByLabelText('Client id'),
      'unknown-client',
    )
    await userEvent.type(within(dialog).getByLabelText('Client secret'), 'shh')
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Save provider' }),
    )
    await waitFor(() =>
      expect(within(dialog).getByLabelText('Client id')).toHaveAttribute(
        'aria-invalid',
        'true',
      ),
    )
    await expect(dialog).toBeInTheDocument()
  },
})

/** An error without a field lands on the dialog itself, above the form. */
export const SaveFailsWithFormError = meta.story({
  beforeEach({ msw }) {
    msw.use(
      mockCreateIdentityProviderMutationBlocks(() =>
        HttpResponse.json({
          errors: [{ message: 'The provider could not be reached.' }],
        }),
      ),
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await canvas.findByText('Google')
    await userEvent.click(canvas.getByRole('button', { name: 'Add provider' }))
    const dialog = await body.findByRole('dialog', {
      name: 'Add identity provider',
    })
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'From template' }),
    )
    await userEvent.click(await body.findByRole('menuitem', { name: 'Google' }))
    await userEvent.type(within(dialog).getByLabelText('Client id'), 'c')
    await userEvent.type(within(dialog).getByLabelText('Client secret'), 'shh')
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Save provider' }),
    )
    await expect(
      await within(dialog).findByText('The provider could not be reached.'),
    ).toBeVisible()
  },
})

import { HttpResponse } from 'msw'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import type { AuthorizedAppsQuery } from '#gql/graphql.js'

import preview from '#.storybook/preview'
import {
  adminStoryDecorators,
  rowActionsButton,
} from '#app/admin/__fixtures__/admin-story-providers.jsx'
import {
  mockAuthorizedAppsQueryBlocks,
  mockRevokeAppAccessMutationBlocks,
} from '#cms/static/__mocks__/msw.js'

import { AuthorizedAppsSection } from './authorized-apps-section.js'

type App = NonNullable<
  NonNullable<AuthorizedAppsQuery['authorizedApps']>['nodes'][number]
>

const STORY_APPS: App[] = [
  {
    __typename: 'AuthorizedApp',
    clientId: 'claude',
    name: 'Claude',
    scopes: ['content:read', 'content:write'],
    grantedAt: '2026-10-01T09:00:00Z',
    lastUsedAt: '2026-10-16T08:30:00Z',
  },
  {
    __typename: 'AuthorizedApp',
    clientId: 'site-preview',
    name: 'Site preview',
    scopes: ['content:read'],
    grantedAt: '2026-09-12T14:00:00Z',
    lastUsedAt: null,
  },
]

const revokedApps = fn()

function serveApps(initial: App[]) {
  let apps = initial
  return [
    mockAuthorizedAppsQueryBlocks(() =>
      HttpResponse.json({
        data: {
          authorizedApps: {
            __typename: 'AuthorizedAppConnection',
            nodes: apps,
          },
        },
      }),
    ),
    mockRevokeAppAccessMutationBlocks(({ variables }) => {
      revokedApps(variables.clientId)
      apps = apps.filter((app) => app.clientId !== variables.clientId)
      return HttpResponse.json({ data: { revokeAppAccess: { result: true } } })
    }),
  ]
}

const meta = preview.meta({
  title: 'App/Settings/Authorized apps',
  component: AuthorizedAppsSection,
  decorators: [
    (Story) => (
      <div style={{ width: '36rem', height: '20rem', display: 'flex' }}>
        <Story />
      </div>
    ),
    ...adminStoryDecorators,
  ],
  beforeEach: [
    ({ msw }) => {
      msw.use(...serveApps(STORY_APPS))
    },
    () => {
      revokedApps.mockClear()
    },
  ],
})

/** Each app shows what it may do and when it last obtained a token. */
export const Default = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByText('Claude')).toBeVisible()
    expect(canvas.getByText('2 apps')).toBeVisible()
  },
})

/** Revoking an app asks first and removes it from the list. */
export const Revoke = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const row = (await canvas.findByText('Site preview')).closest('tr')!
    await userEvent.click(rowActionsButton(row))
    await userEvent.click(
      await within(document.body).findByRole('menuitem', {
        name: 'Revoke access',
      }),
    )
    const dialog = await within(document.body).findByRole('alertdialog')
    expect(
      within(dialog).getByText('Revoke access for Site preview?'),
    ).toBeVisible()
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Revoke access' }),
    )

    await waitFor(() =>
      expect(revokedApps).toHaveBeenCalledWith('site-preview'),
    )
    await waitFor(() =>
      expect(canvas.queryByText('Site preview')).not.toBeInTheDocument(),
    )
  },
})

/** Without authorized apps the grid says so. */
export const Empty = meta.story({
  beforeEach: ({ msw }) => {
    msw.use(...serveApps([]))
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(
      await canvas.findByText('No apps can act on your behalf.'),
    ).toBeVisible()
  },
})

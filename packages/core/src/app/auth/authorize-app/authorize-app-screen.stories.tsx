import { expect, fn, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { ALL_OAUTH_SCOPES } from '#auth-actions'

import { withAuthCardWidth } from '../auth-card.story-fixtures.js'
import { AuthorizeAppScreen } from './authorize-app-screen.js'
import { extraScopes, resolveScopeGrants } from './granted-scopes.js'

/**
 * Consent screen for the OAuth authorization-code flow — where an MCP client
 * such as Claude lands after signing in. A user can only delegate access they
 * already hold.
 */
const meta = preview.meta({
  title: 'Auth/AuthorizeAppScreen',
  component: AuthorizeAppScreen,
  parameters: {
    layout: 'centered',
  },
  decorators: [withAuthCardWidth],
  args: {
    onAccept: fn(),
    onDeny: fn(),
  },
})

/**
 * An editor granting read and write access to a named client. The redirect
 * host comes from the signed request — the one identity claim an openly
 * registered client cannot choose freely.
 */
export const Default = meta.story({
  args: {
    client: { clientId: 'abc123', clientName: 'Claude' },
    grants: resolveScopeGrants(
      ['content:read', 'content:write'],
      ['content_read', 'content_write'],
    ),
    redirect: { kind: 'web', host: 'claude.ai' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText(/continue on claude\.ai/u)
  },
})

/**
 * A native client such as Claude Code receives the redirect on a loopback
 * port, where any local process could listen — the screen says so instead of
 * naming a host.
 */
export const LoopbackRedirect = meta.story({
  args: {
    client: { clientId: 'abc123', clientName: 'Claude Code' },
    grants: resolveScopeGrants(
      ['content:read', 'content:write'],
      ['content_read', 'content_write'],
    ),
    redirect: { kind: 'loopback' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText(/started this request yourself/iu)
  },
})

/** An app that returns to its own link scheme: the screen names the scheme, since the rest of the address is the client's to choose. */
export const AppRedirect = meta.story({
  args: {
    client: { clientId: 'abc123', clientName: 'Notes' },
    grants: resolveScopeGrants(['content:read'], ['content_read']),
    redirect: { kind: 'app', scheme: 'com.example.notes' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText(/opens "com\.example\.notes" links/u)
  },
})

/**
 * What an MCP client such as Claude asks for. `offline_access` is not a
 * permission — it only lets the app refresh its five-minute access token. The
 * request is granted whole or denied: the resource requires its scopes
 * together, so there is nothing to untick.
 */
export const WithOfflineAccess = meta.story({
  args: {
    client: { clientId: 'abc123', clientName: 'Claude' },
    grants: resolveScopeGrants(
      ['content:read', 'content:write', 'offline_access'],
      ['content_read', 'content_write'],
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText(/stay connected/iu)

    expect(canvas.queryAllByRole('checkbox')).toHaveLength(0)
    expect(canvas.getByRole('button', { name: /^authorize$/iu })).toBeEnabled()
  },
})

const MCP_REQUEST = ['content:read', 'asset:read', 'offline_access']
const EDITOR_PERMISSIONS = [
  'content_read',
  'content_write',
  'asset_read',
  'asset_write',
] as const

/** An MCP client asks for read access; ticking more spares it a later step-up. */
export const WithExtras = meta.story({
  args: {
    client: { clientId: 'abc123', clientName: 'Claude Code' },
    grants: resolveScopeGrants(MCP_REQUEST, EDITOR_PERMISSIONS),
    extras: extraScopes(
      resolveScopeGrants(MCP_REQUEST, EDITOR_PERMISSIONS),
      EDITOR_PERMISSIONS,
      ALL_OAUTH_SCOPES,
    ),
  },
  play: async ({ args, canvasElement, userEvent }) => {
    const canvas = within(canvasElement)
    const checkboxIn = (label: RegExp) =>
      within(canvas.getByText(label).closest('tr')!).getByRole('checkbox')

    await canvas.findByText(/won't have to ask again/iu)
    expect(checkboxIn(/read your content/iu)).toBeChecked()
    expect(checkboxIn(/read your content/iu)).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(checkboxIn(/create and change your content/iu)).not.toBeChecked()

    await userEvent.click(checkboxIn(/create and change your content/iu))
    await userEvent.click(canvas.getByRole('button', { name: /^authorize$/iu }))

    expect(args.onAccept).toHaveBeenCalledWith([
      ...MCP_REQUEST,
      'content:write',
    ])
  },
})

/**
 * Signing in to another application with an rblocks account. Identity scopes
 * delegate no authority, so any signed-in user can grant them and the card
 * says the application wants to sign them in rather than act for them.
 */
export const SignInOnly = meta.story({
  args: {
    client: { clientId: 'intranet', clientName: 'Intranet' },
    grants: resolveScopeGrants(['openid', 'profile', 'email'], []),
    redirect: { kind: 'web', host: 'intranet.example.com' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText(/wants to sign you in/iu)
    expect(canvas.getByText(/read your email address/iu)).toBeVisible()
    expect(canvas.getByRole('button', { name: /^authorize$/iu })).toBeEnabled()
  },
})

/**
 * The user holds none of the permissions asked for, and `offline_access` alone
 * conveys no authority — so the warning stands and authorizing stays disabled.
 */
export const OnlyOfflineAccessGrantable = meta.story({
  args: {
    client: { clientId: 'abc123', clientName: 'Claude' },
    grants: resolveScopeGrants(
      ['content:read', 'content:write', 'offline_access'],
      [],
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(
      await canvas.findByRole('button', { name: /^authorize$/iu }),
    ).toBeDisabled()
  },
})

/**
 * The application asked for more than this user holds. The surplus is listed as
 * withheld and is left out of the grant entirely.
 */
export const PartiallyGrantable = meta.story({
  args: {
    client: { clientId: 'abc123', clientName: 'Claude' },
    grants: resolveScopeGrants(
      ['content:read', 'content:write', 'document:publish', 'audit:read'],
      ['content_read', 'content_write'],
    ),
  },
})

/**
 * Nothing the application asked for is grantable, so authorizing is disabled.
 */
export const NothingGrantable = meta.story({
  args: {
    client: { clientId: 'abc123', clientName: 'Claude' },
    grants: resolveScopeGrants(['audit:read'], ['content_read']),
  },
})

/**
 * Dynamically registered clients may omit their metadata, so the screen falls
 * back to a neutral label.
 */
export const WithoutClientMetadata = meta.story({
  args: {
    client: { clientId: 'abc123' },
    grants: resolveScopeGrants(['content:read'], ['content_read']),
  },
})

/**
 * Scopes the app has no copy for are shown verbatim rather than hidden.
 */
export const UnknownScope = meta.story({
  args: {
    client: { clientId: 'abc123', clientName: 'Some Agent' },
    grants: [
      { scope: 'content:read', grantable: true, kind: 'permission' },
      { scope: 'experimental:beta', grantable: true, kind: 'permission' },
    ],
  },
})

/**
 * Both actions are disabled while the consent request is in flight.
 */
export const Submitting = meta.story({
  args: {
    client: { clientId: 'abc123', clientName: 'Claude' },
    grants: resolveScopeGrants(['content:read'], ['content_read']),
    submitting: true,
  },
})

/**
 * A failed consent request keeps the user on the screen so they can retry.
 */
export const WithError = meta.story({
  args: {
    client: { clientId: 'abc123', clientName: 'Claude' },
    grants: resolveScopeGrants(['content:read'], ['content_read']),
    error: 'This authorization request has expired. Please start again.',
  },
})

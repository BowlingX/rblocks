import { UsageError } from '@rblocks/cli-kit'
import { NATIVE_APP_CLIENT_ID } from '@rblocks/core/auth-actions'
import { describe, expect, test } from 'vitest'

import { parseAuthSettingsArgs } from '#cli/auth-settings.js'
import { parseMigrateArgs } from '#cli/migrate.js'
import { parseProvisionArgs } from '#cli/provision.js'

describe('parseMigrateArgs', () => {
  test('applies committed migrations only by default', () => {
    expect(parseMigrateArgs([])).toEqual({ current: false })
    expect(parseMigrateArgs(['--current'])).toEqual({ current: true })
  })

  test('rejects unknown flags as a usage error', () => {
    expect(() => parseMigrateArgs(['--shadow'])).toThrow(UsageError)
  })
})

describe('parseAuthSettingsArgs', () => {
  test('reads the switch and the output format', () => {
    expect(parseAuthSettingsArgs([])).toEqual({ patch: {}, json: false })
    expect(
      parseAuthSettingsArgs([
        '--password-sign-in',
        'off',
        '--second-factor',
        'on',
        '--json',
      ]),
    ).toEqual({
      patch: { passwordSignInEnabled: false, secondFactorRequired: true },
      json: true,
    })
  })

  test('rejects values other than on and off', () => {
    expect(() =>
      parseAuthSettingsArgs(['--password-sign-in', 'maybe']),
    ).toThrow(UsageError)
  })
})

describe('parseProvisionArgs', () => {
  test('runs only the always-on steps without any variables', () => {
    expect(parseProvisionArgs([], {})).toEqual({
      superuserUrl: undefined,
      allowSchemaReset: false,
      nativeAppClientId: NATIVE_APP_CLIENT_ID,
      nativeAppSkipConsent: false,
      skipCors: false,
      admin: undefined,
      siteClient: undefined,
      mcpClient: undefined,
    })
  })

  test('reads the flags and the provisioning variables', () => {
    expect(
      parseProvisionArgs(['--skip-cors'], {
        PROVISION_SUPERUSER_DATABASE_URL: 'postgres://postgres@db/postgres',
        PROVISION_ALLOW_SCHEMA_RESET: 'true',
        PROVISION_NATIVE_APP_SKIP_CONSENT: 'true',
        PROVISION_ADMIN_EMAIL: 'admin@example.com',
        PROVISION_ADMIN_PASSWORD: 'admin-secret',
        BLOCKS_OAUTH_CLIENT_ID: 'site',
        BLOCKS_OAUTH_CLIENT_SECRET: 'site-secret',
        BLOCKS_MCP_CLIENT_ID: 'mcp',
        BLOCKS_MCP_CLIENT_SECRET: 'mcp-secret',
      }),
    ).toEqual({
      superuserUrl: 'postgres://postgres@db/postgres',
      allowSchemaReset: true,
      nativeAppClientId: NATIVE_APP_CLIENT_ID,
      nativeAppSkipConsent: true,
      skipCors: true,
      admin: { email: 'admin@example.com', password: 'admin-secret' },
      siteClient: { clientId: 'site', clientSecret: 'site-secret' },
      mcpClient: { clientId: 'mcp', clientSecret: 'mcp-secret' },
    })
    expect(
      parseProvisionArgs(['--allow-schema-reset'], {}).allowSchemaReset,
    ).toBe(true)
    expect(
      parseProvisionArgs(['--native-app-skip-consent'], {})
        .nativeAppSkipConsent,
    ).toBe(true)
  })

  test('reads the native app client from the flag or the environment', () => {
    const env = { BLOCKS_NATIVE_CLIENT_ID: 'com.example.app' }
    expect(parseProvisionArgs([], env).nativeAppClientId).toBe(
      'com.example.app',
    )
    expect(
      parseProvisionArgs(['--native-app-client-id', 'com.example.other'], env)
        .nativeAppClientId,
    ).toBe('com.example.other')
    expect(() =>
      parseProvisionArgs(['--native-app-skip-consent'], env),
    ).toThrow(UsageError)
  })

  test('rejects half of a credential pair as a usage error', () => {
    expect(() =>
      parseProvisionArgs([], { BLOCKS_OAUTH_CLIENT_ID: 'site' }),
    ).toThrow('BLOCKS_OAUTH_CLIENT_SECRET')
    expect(() =>
      parseProvisionArgs([], { PROVISION_ADMIN_PASSWORD: 'secret' }),
    ).toThrow(UsageError)
  })
})

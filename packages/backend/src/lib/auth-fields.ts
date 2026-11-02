import type { BetterAuthOptions } from 'better-auth'
import type { UserWithRole } from 'better-auth/plugins/admin'

import { COLOR_SCHEMES, THEMES } from '@rblocks/core/ui/theme/color-schemes'
import * as z from 'zod'

import type { RoleName } from './permissions.js'

import {
  DEFAULT_LOCALE,
  DEFAULT_TIME_ZONE,
  isValidTimeZone,
  SUPPORTED_LOCALES,
} from './i18n/locales.js'

export const userAdditionalFields = {
  locale: {
    type: 'string',
    required: false,
    input: true,
    defaultValue: DEFAULT_LOCALE,
    validator: { input: z.enum(SUPPORTED_LOCALES) },
  },
  timezone: {
    type: 'string',
    required: false,
    input: true,
    defaultValue: DEFAULT_TIME_ZONE,
    validator: { input: z.string().refine(isValidTimeZone) },
  },
  theme: {
    type: 'string',
    required: false,
    input: true,
    validator: { input: z.enum(THEMES) },
  },
  colorScheme: {
    type: 'string',
    required: false,
    input: true,
    validator: { input: z.enum(COLOR_SCHEMES) },
  },
} satisfies NonNullable<
  NonNullable<BetterAuthOptions['user']>['additionalFields']
>

const grantField = { type: 'string', required: false, input: false } as const

/** Set on a session handed off from an application's grant; see migration `38-handoff-sessions.sql`. */
export const sessionAdditionalFields = {
  grantClientId: grantField,
  grantSessionId: grantField,
  grantScope: grantField,
} satisfies NonNullable<
  NonNullable<BetterAuthOptions['session']>['additionalFields']
>

/** The admin plugin's user columns are added at runtime, so `customSession` sees the base `User`. */
export type AppUser = Omit<UserWithRole, 'role' | 'banned'> & {
  role?: RoleName | null
  banned?: boolean | null
}

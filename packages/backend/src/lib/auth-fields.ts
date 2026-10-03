import type { BetterAuthOptions } from 'better-auth'
import type { UserWithRole } from 'better-auth/plugins/admin'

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
} satisfies NonNullable<
  NonNullable<BetterAuthOptions['user']>['additionalFields']
>

/** The admin plugin's user columns are added at runtime, so `customSession` sees the base `User`. */
export type AppUser = Omit<UserWithRole, 'role' | 'banned'> & {
  role?: RoleName | null
  banned?: boolean | null
}

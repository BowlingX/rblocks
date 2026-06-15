import type { BetterAuthOptions } from 'better-auth'

import { z } from 'zod'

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

import type { IntlShape } from 'react-intl'

import { z } from 'zod'

import type { OauthClientInput } from '#gql/graphql.js'

import { validateRedirectUriShape } from '#auth-actions'
import { type PropsOf, defineComponent, field } from '#schema'

import { messages } from './clients.lang.js'
import { clientCustomField } from './scope-checklist.js'

const APPLICATION_TYPES = ['web', 'native'] as const

/**
 * Only the type-agnostic half of the rule, so a typo is caught as it is typed;
 * the https and loopback rules belong to the application type and are enforced
 * when the client is written.
 */
export const redirectUriList = field
  .array(field.string())
  .min(1)
  .superRefine((uris, ctx) => {
    for (const uri of uris) {
      try {
        validateRedirectUriShape(uri)
      } catch (error) {
        ctx.addIssue({
          code: 'custom',
          message: error instanceof Error ? error.message : 'Invalid URI',
        })
      }
    }
  })

/**
 * Both branches would share one ui-schema entry under the same property name,
 * so the app branch names its scopes apart from the machine one.
 */
export function createClientDefinition(intl: IntlShape) {
  return defineComponent({
    type: 'oauthClient',
    props: field.object({
      name: field
        .string({ label: intl.formatMessage(messages.nameLabel) })
        .min(1),
      clientId: field
        .string({
          label: intl.formatMessage(messages.clientIdLabel),
          description: intl.formatMessage(messages.clientIdDescription),
        })
        .optional(),
      config: field.discriminatedUnion(
        'kind',
        [
          z.object({
            kind: z.literal('machine'),
            scopes: clientCustomField(field.array(field.string()).min(1), {
              label: intl.formatMessage(messages.scopesLabel),
              control: { name: 'scopes', options: { app: false } },
            }),
          }),
          z.object({
            kind: z.literal('app'),
            redirectUris: clientCustomField(redirectUriList, {
              label: intl.formatMessage(messages.redirectUrisLabel),
              description: intl.formatMessage(messages.redirectUrisDescription),
              control: { name: 'tags', options: { domains: false } },
            }),
            applicationType: field
              .enum({
                label: intl.formatMessage(messages.applicationTypeLabel),
                description: intl.formatMessage(
                  messages.applicationTypeDescription,
                ),
                options: APPLICATION_TYPES.map((value) => ({
                  value,
                  label: intl.formatMessage(
                    value === 'web' ? messages.typeWeb : messages.typeNative,
                  ),
                })),
              })
              .default('web'),
            confidential: field
              .boolean({
                widget: 'switch',
                label: intl.formatMessage(messages.confidentialLabel),
                placeholder: intl.formatMessage(
                  messages.confidentialPlaceholder,
                ),
                description: intl.formatMessage(
                  messages.confidentialDescription,
                ),
              })
              .default(true),
            appScopes: clientCustomField(field.array(field.string()).min(1), {
              label: intl.formatMessage(messages.scopesLabel),
              control: { name: 'scopes', options: { app: true } },
            }),
            skipConsent: field
              .boolean({
                widget: 'switch',
                label: intl.formatMessage(messages.skipConsentLabel),
                placeholder: intl.formatMessage(
                  messages.skipConsentPlaceholder,
                ),
                description: intl.formatMessage(
                  messages.skipConsentDescription,
                ),
              })
              .default(false),
          }),
        ],
        {
          widget: 'plain',
          label: intl.formatMessage(messages.kindLabel),
          discriminatorLabel: intl.formatMessage(messages.kindLabel),
          discriminatorWidget: 'radio',
          optionLabels: {
            machine: intl.formatMessage(messages.kindMachine),
            app: intl.formatMessage(messages.kindApp),
          },
        },
      ),
    }),
  })
}

export type ClientFormData = PropsOf<ReturnType<typeof createClientDefinition>>

export type ClientKind = ClientFormData['config']['kind']

export const INITIAL_CLIENT: ClientFormData = {
  name: '',
  clientId: '',
  config: {
    kind: 'machine',
    scopes: ['publish:read', 'content:read_published'],
  },
}

const APP_FIELD_PATHS: Record<string, string> = {
  scopes: 'config.appScopes',
  redirectUris: 'config.redirectUris',
  applicationType: 'config.applicationType',
  confidential: 'config.confidential',
  skipConsent: 'config.skipConsent',
}

/** Server field names are flat; the form nests each branch under `config`. */
export function clientFieldPath(kind: ClientKind, path: string) {
  if (kind === 'machine') return path === 'scopes' ? 'config.scopes' : path
  return APP_FIELD_PATHS[path] ?? path
}

/** The mutation input the chosen branch describes. */
export function clientInput(data: ClientFormData): OauthClientInput {
  const common = { name: data.name, clientId: data.clientId || null }
  if (data.config.kind === 'machine') {
    return { ...common, kind: 'machine', scopes: data.config.scopes }
  }
  const {
    redirectUris,
    applicationType,
    confidential,
    appScopes,
    skipConsent,
  } = data.config
  return {
    ...common,
    kind: 'app',
    scopes: appScopes,
    redirectUris,
    applicationType,
    confidential,
    skipConsent,
  }
}

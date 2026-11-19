import type { IntlShape, MessageDescriptor } from 'react-intl'

import * as z from 'zod'

import type { OauthClientInput } from '#gql/graphql.js'

import { validateRedirectUriShape } from '#auth-actions'
import { type PropsOf, defineComponent, field } from '#schema'

import { messages } from './clients.lang.js'
import { clientCustomField } from './scope-checklist.js'

/**
 * Only the type-agnostic half of the rule, so a typo is caught as it is typed;
 * the https and loopback rules belong to the application type and are enforced
 * when the client is written.
 */
const redirectUriList = field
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

export function redirectUrisField(intl: IntlShape) {
  return clientCustomField(redirectUriList, {
    label: intl.formatMessage(messages.redirectUrisLabel),
    description: intl.formatMessage(messages.redirectUrisDescription),
    control: { name: 'tags', options: { domains: false } },
  })
}

function isJson(value: string) {
  try {
    JSON.parse(value)
    return true
  } catch {
    return false
  }
}

/** A pasted JWK Set or single JWK; the server validates the keys. */
export function jwksBranch(intl: IntlShape) {
  return z.object({
    source: z.literal('jwks'),
    jwks: field
      .string({
        label: intl.formatMessage(messages.jwksLabel),
        widget: 'textarea',
        mono: true,
      })
      .refine(isJson, { error: intl.formatMessage(messages.jwksInvalid) }),
  })
}

/** The server fetches the keys from this URL and checks its origin on save. */
export function jwksUriBranch(intl: IntlShape) {
  return z.object({
    source: z.literal('jwksUri'),
    jwksUri: field.url(
      { label: intl.formatMessage(messages.jwksUriLabel) },
      {
        protocol: /^https$/u,
        error: intl.formatMessage(messages.jwksUriInvalid),
      },
    ),
  })
}

function unionMeta(label: string, optionLabels: Record<string, string>) {
  return {
    widget: 'plain',
    label,
    discriminatorLabel: label,
    optionLabels,
  } as const
}

function radioUnionMeta(label: string, optionLabels: Record<string, string>) {
  return {
    ...unionMeta(label, optionLabels),
    discriminatorWidget: 'radio',
  } as const
}

export function keySourceMeta(intl: IntlShape) {
  return radioUnionMeta(intl.formatMessage(messages.keySourceLabel), {
    secret: intl.formatMessage(messages.keySourceSecret),
    jwks: intl.formatMessage(messages.keySourceJwks),
    jwksUri: intl.formatMessage(messages.keySourceJwksUri),
  })
}

export type KeySource = Extract<
  ClientFormData['config'],
  { kind: 'machine' }
>['keys']

/** Both null means the client authenticates with a secret. */
export function keyInput(keys: KeySource) {
  return {
    jwks: keys.source === 'jwks' ? (JSON.parse(keys.jwks) as unknown) : null,
    jwksUri: keys.source === 'jwksUri' ? keys.jwksUri : null,
  }
}

export function scopesField(intl: IntlShape, app: boolean) {
  return clientCustomField(field.array(field.string()).min(1), {
    label: intl.formatMessage(messages.scopesLabel),
    control: { name: 'scopes', options: { app } },
  })
}

type SwitchName = 'confidential' | 'skipConsent' | 'sessionHandoff'

const SWITCH_PLACEHOLDERS: Partial<Record<SwitchName, MessageDescriptor>> = {
  confidential: messages.confidentialPlaceholder,
  skipConsent: messages.skipConsentPlaceholder,
}

export function switchField(intl: IntlShape, name: SwitchName) {
  const placeholder = SWITCH_PLACEHOLDERS[name]
  return field.boolean({
    widget: 'switch',
    label: intl.formatMessage(messages[`${name}Label` as const]),
    ...(placeholder && { placeholder: intl.formatMessage(placeholder) }),
    description: intl.formatMessage(messages[`${name}Description` as const]),
  })
}

function machineBranch(intl: IntlShape) {
  return z.object({
    kind: z.literal('machine'),
    scopes: scopesField(intl, false),
    keys: field.discriminatedUnion(
      'source',
      [
        z.object({ source: z.literal('secret') }),
        jwksBranch(intl),
        jwksUriBranch(intl),
      ],
      keySourceMeta(intl),
    ),
  })
}

function applicationUnion(intl: IntlShape) {
  const confidential = switchField(intl, 'confidential').default(true)
  return field
    .discriminatedUnion(
      'applicationType',
      [
        z.object({
          applicationType: z.literal('web'),
          confidential,
        }),
        z.object({
          applicationType: z.literal('native'),
          confidential,
          sessionHandoff: switchField(intl, 'sessionHandoff').default(false),
        }),
      ],
      {
        ...unionMeta(intl.formatMessage(messages.applicationTypeLabel), {
          web: intl.formatMessage(messages.typeWeb),
          native: intl.formatMessage(messages.typeNative),
        }),
        discriminatorDescription: intl.formatMessage(
          messages.applicationTypeDescription,
        ),
      },
    )
    .default({ applicationType: 'web', confidential: true })
}

/**
 * Both branches would share one ui-schema entry under the same property name,
 * so the app branch names its scopes apart from the machine one.
 */
function appBranch(intl: IntlShape) {
  return z.object({
    kind: z.literal('app'),
    redirectUris: redirectUrisField(intl),
    application: applicationUnion(intl),
    appScopes: scopesField(intl, true),
    skipConsent: switchField(intl, 'skipConsent').default(false),
  })
}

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
        [machineBranch(intl), appBranch(intl)],
        radioUnionMeta(intl.formatMessage(messages.kindLabel), {
          machine: intl.formatMessage(messages.kindMachine),
          app: intl.formatMessage(messages.kindApp),
        }),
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
    keys: { source: 'secret' },
  },
}

const KEY_FIELD_PATHS: Record<string, string> = {
  jwks: 'keys.jwks',
  jwksUri: 'keys.jwksUri',
}

/** Server key field names are flat; both forms nest them under `keys`. */
export function keyFieldPath(path: string) {
  return KEY_FIELD_PATHS[path] ?? path
}

function machineFieldPath(path: string) {
  if (path === 'scopes') return 'config.scopes'
  const keyPath = KEY_FIELD_PATHS[path]
  return keyPath ? `config.${keyPath}` : path
}

const APP_FIELD_PATHS: Record<string, string> = {
  scopes: 'config.appScopes',
  redirectUris: 'config.redirectUris',
  applicationType: 'config.application.applicationType',
  confidential: 'config.application.confidential',
  sessionHandoff: 'config.application.sessionHandoff',
  skipConsent: 'config.skipConsent',
}

/** Server field names are flat; the form nests each branch under `config`. */
export function clientFieldPath(kind: ClientKind, path: string) {
  return kind === 'machine'
    ? machineFieldPath(path)
    : (APP_FIELD_PATHS[path] ?? path)
}

/** The mutation input the chosen branch describes. */
export function clientInput(data: ClientFormData): OauthClientInput {
  const common = { name: data.name, clientId: data.clientId || null }
  if (data.config.kind === 'machine') {
    const { scopes, keys } = data.config
    return { ...common, kind: 'machine', scopes, ...keyInput(keys) }
  }
  const { redirectUris, application, appScopes, skipConsent } = data.config
  return {
    ...common,
    kind: 'app',
    scopes: appScopes,
    redirectUris,
    skipConsent,
    applicationType: application.applicationType,
    confidential: application.confidential,
    ...(application.applicationType === 'native' && {
      sessionHandoff: application.sessionHandoff,
    }),
  }
}

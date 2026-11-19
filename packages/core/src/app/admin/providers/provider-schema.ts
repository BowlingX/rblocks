import type { IntlShape } from 'react-intl'

import type { IdentityProviderRowFragment } from '#gql/graphql.js'

import { compactNodes } from '#cms/restore/use-compact-nodes.js'
import { type PropsOf, defineComponent, field } from '#schema'

import { roleOptions } from '../users/user-status.js'
import { providerCustomField } from './provider-controls.js'
import { DEFAULT_SCOPES } from './provider-templates.js'
import { messages } from './providers.lang.js'
import { EMPTY_MAPPING, roleMappingFromJson } from './role-mapping.js'

const PROVIDER_ID_RE = /^[a-z0-9][a-z0-9-]{1,62}$/u

function clientSecretField(intl: IntlShape, hasClientSecret: boolean) {
  const label = intl.formatMessage(messages.clientSecretLabel)
  if (!hasClientSecret) return field.password({ label })
  const description = intl.formatMessage(messages.clientSecretDescription)
  return field.password({ label, description, secretIsSet: true }).optional()
}

function roleMappingField(intl: IntlShape) {
  return field
    .object(
      {
        claim: field
          .string({
            label: intl.formatMessage(messages.claimLabel),
            placeholder: intl.formatMessage(messages.claimPlaceholder),
          })
          .optional(),
        rules: field
          .array(
            field.object({
              value: field.string({
                label: intl.formatMessage(messages.ruleValue),
              }),
              role: field.enum({
                label: intl.formatMessage(messages.ruleRole),
                options: roleOptions(intl),
              }),
            }),
            {
              label: intl.formatMessage(messages.rulesLabel),
              orderable: false,
            },
          )
          .optional(),
        default: field
          .enum({
            label: intl.formatMessage(messages.defaultRoleLabel),
            description: intl.formatMessage(messages.defaultRoleDescription),
            options: roleOptions(intl),
          })
          .optional(),
      },
      {
        label: intl.formatMessage(messages.roleMappingLabel),
        description: intl.formatMessage(messages.roleMappingDescription),
        descriptionVariant: 'info',
        widget: 'collapsed',
      },
    )
    .optional()
}

export function createProviderDefinition(
  intl: IntlShape,
  hasClientSecret: boolean,
  editing = false,
) {
  return defineComponent({
    type: 'identityProvider',
    props: field.object({
      displayName: field
        .string({
          label: intl.formatMessage(messages.displayNameLabel),
          description: intl.formatMessage(messages.displayNameDescription),
        })
        .min(1),
      providerId: field
        .string({
          label: intl.formatMessage(messages.providerIdLabel),
          description: intl.formatMessage(messages.providerIdDescription),
          readonly: editing,
        })
        .regex(PROVIDER_ID_RE),
      issuer: field.url(
        {
          label: intl.formatMessage(messages.issuerLabel),
          description: intl.formatMessage(messages.issuerDescription),
        },
        { protocol: /^https?$/u },
      ),
      clientId: field
        .string({ label: intl.formatMessage(messages.clientIdLabel) })
        .min(1),
      clientSecret: clientSecretField(intl, hasClientSecret),
      scopes: providerCustomField(field.array(field.string()), {
        label: intl.formatMessage(messages.scopesLabel),
        control: { name: 'tags', options: { domains: false } },
      }),
      allowedDomains: providerCustomField(field.array(field.string()), {
        label: intl.formatMessage(messages.allowedDomainsLabel),
        description: intl.formatMessage(messages.allowedDomainsDescription),
        control: { name: 'tags', options: { domains: true } },
      }),
      roleMapping: roleMappingField(intl),
      pkce: field.boolean({ label: intl.formatMessage(messages.pkceLabel) }),
      enabled: field.boolean({
        label: intl.formatMessage(messages.enabledLabel),
      }),
    }),
  })
}

export type ProviderFormData = PropsOf<
  ReturnType<typeof createProviderDefinition>
>

export const EMPTY_PROVIDER: ProviderFormData = {
  displayName: '',
  providerId: '',
  issuer: '',
  clientId: '',
  clientSecret: '',
  scopes: DEFAULT_SCOPES,
  allowedDomains: [],
  roleMapping: EMPTY_MAPPING,
  pkce: true,
  enabled: true,
}

/** The form's values for a stored provider; defaults for a new one. The secret stays empty. */
export function providerFormData(
  provider: IdentityProviderRowFragment | null | undefined,
): ProviderFormData {
  if (!provider) return EMPTY_PROVIDER
  return {
    displayName: provider.displayName ?? '',
    providerId: provider.providerId ?? '',
    issuer: provider.issuer ?? '',
    clientId: provider.clientId ?? '',
    clientSecret: '',
    scopes: compactNodes(provider.scopes),
    allowedDomains: compactNodes(provider.allowedDomains),
    roleMapping: roleMappingFromJson(provider.roleMapping),
    pkce: provider.pkce ?? true,
    enabled: provider.enabled ?? true,
  }
}

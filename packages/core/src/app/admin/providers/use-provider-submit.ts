'use client'

import { useCallback } from 'react'

import type { ErrorSchema } from '@rjsf/utils'

import { useApolloClient } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type { IdentityProviderRowFragment } from '#gql/graphql.js'

import { compactNodes } from '#cms/restore/use-compact-nodes.js'
import { fieldErrorSchema, useErrorSchema } from '#ui/form/json-form'
import { useToast } from '#ui/toast'

import type { ProviderFormData } from './provider-schema.js'

import {
  CreateIdentityProviderMutation,
  UpdateIdentityProviderMutation,
} from '../operations.js'
import { EMPTY_PROVIDER } from './provider-schema.js'
import { messages } from './providers.lang.js'
import { roleMappingFromJson, roleMappingToJson } from './role-mapping.js'
import { PROVIDER_REFETCH } from './use-provider-actions.js'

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

function hasRulesWithoutClaim(mapping: ProviderFormData['roleMapping']) {
  return Boolean(
    mapping?.rules?.some((rule) => rule.value.trim()) && !mapping.claim?.trim(),
  )
}

function toInput(data: ProviderFormData) {
  return {
    displayName: data.displayName,
    providerId: data.providerId,
    issuer: data.issuer,
    clientId: data.clientId,
    clientSecret: data.clientSecret || null,
    scopes: data.scopes,
    allowedDomains: data.allowedDomains,
    roleMapping: roleMappingToJson(data.roleMapping),
    pkce: data.pkce,
    enabled: data.enabled,
  }
}

/** Create or update mutation for the provider form; resolves to the form errors, or null once saved. */
export function useProviderSubmit(
  provider: IdentityProviderRowFragment | null | undefined,
) {
  const intl = useIntl()
  const toast = useToast()
  const toErrorSchema = useErrorSchema()
  const client = useApolloClient()

  return useCallback(
    async (data: ProviderFormData): Promise<ErrorSchema<unknown> | null> => {
      if (hasRulesWithoutClaim(data.roleMapping)) {
        return fieldErrorSchema(
          intl.formatMessage(messages.claimRequired),
          'roleMapping.claim',
        )
      }
      const input = toInput(data)
      try {
        await (provider
          ? client.mutate({
              mutation: UpdateIdentityProviderMutation,
              variables: { id: provider.rowId, input },
            })
          : client.mutate({
              mutation: CreateIdentityProviderMutation,
              variables: { input },
              refetchQueries: PROVIDER_REFETCH,
            }))
      } catch (caught) {
        return toErrorSchema(caught)
      }
      toast.add({
        title: intl.formatMessage(messages.saved),
        type: 'success',
      })
      return null
    },
    [provider, client, toast, intl, toErrorSchema],
  )
}

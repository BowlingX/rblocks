'use client'

import { useCallback } from 'react'

import type { ErrorSchema } from '@rjsf/utils'

import { useMutation } from '@apollo/client/react'
import { useIntl } from 'react-intl'

import type { IdentityProviderRowFragment } from '#gql/graphql.js'

import { fieldErrorSchema } from '#ui/form/json-form'
import { useToast } from '#ui/toast'

import type { ProviderFormData } from './provider-schema.js'

import {
  CreateIdentityProviderMutation,
  UpdateIdentityProviderMutation,
} from '../operations.js'
import { useAdminErrorSchema } from '../use-admin-error-schema.js'
import { EMPTY_PROVIDER } from './provider-schema.js'
import { messages } from './providers.lang.js'
import { roleMappingFromJson, roleMappingToJson } from './role-mapping.js'
import { PROVIDER_REFETCH } from './use-provider-actions.js'

const strings = (list: readonly (string | null)[] | null | undefined) =>
  (list ?? []).filter((entry): entry is string => entry !== null)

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
    scopes: strings(provider.scopes),
    allowedDomains: strings(provider.allowedDomains),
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
  const toErrorSchema = useAdminErrorSchema()
  const [create] = useMutation(CreateIdentityProviderMutation, {
    refetchQueries: PROVIDER_REFETCH,
  })
  const [update] = useMutation(UpdateIdentityProviderMutation)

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
          ? update({ variables: { id: provider.rowId, input } })
          : create({ variables: { input } }))
      } catch (caught) {
        return toErrorSchema(caught)
      }
      toast.add({
        title: intl.formatMessage(messages.saved),
        type: 'success',
      })
      return null
    },
    [provider, update, create, toast, intl, toErrorSchema],
  )
}

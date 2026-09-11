'use client'

import { useId } from 'react'

import { useIntl } from 'react-intl'

import { Collapsible } from '#ui/collapsible'
import { CopyField } from '#ui/copy-button'
import { Field } from '#ui/form/field'

import layout from '../admin-layout.module.css'
import { messages } from './providers.lang.js'

export interface ProviderEndpointsProps {
  issuer: string
  callbackUrl?: string | null
}

function discoveryEndpointOf(issuer: string) {
  return issuer
    ? `${issuer.replace(/\/$/u, '')}/.well-known/openid-configuration`
    : ''
}

/** Discovery document and callback URL of a provider, folded away below the form. */
export function ProviderEndpoints({
  issuer,
  callbackUrl,
}: ProviderEndpointsProps) {
  const intl = useIntl()
  const ids = { discovery: useId(), callback: useId() }
  const discoveryEndpoint = discoveryEndpointOf(issuer)
  if (!discoveryEndpoint && !callbackUrl) return null
  return (
    <Collapsible
      title={intl.formatMessage(messages.endpointsTitle)}
      defaultOpen={false}
      contentClassName={layout['stack']}
    >
      {discoveryEndpoint ? (
        <Field
          label={intl.formatMessage(messages.discoveryEndpoint)}
          controlId={ids.discovery}
        >
          <CopyField id={ids.discovery} value={discoveryEndpoint} />
        </Field>
      ) : null}
      {callbackUrl ? (
        <Field
          label={intl.formatMessage(messages.callbackUrl)}
          controlId={ids.callback}
        >
          <CopyField id={ids.callback} value={callbackUrl} />
        </Field>
      ) : null}
    </Collapsible>
  )
}

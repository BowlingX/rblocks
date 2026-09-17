'use client'

import { useIntl } from 'react-intl'

import { Collapsible } from '#ui/collapsible'
import { CopyField } from '#ui/copy-button'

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
  const discoveryEndpoint = discoveryEndpointOf(issuer)
  if (!discoveryEndpoint && !callbackUrl) return null
  return (
    <div className={layout['divided']}>
      <Collapsible
        title={intl.formatMessage(messages.endpointsTitle)}
        defaultOpen={false}
        contentClassName={layout['stack']}
      >
        {discoveryEndpoint ? (
          <CopyField
            label={intl.formatMessage(messages.discoveryEndpoint)}
            value={discoveryEndpoint}
          />
        ) : null}
        {callbackUrl ? (
          <CopyField
            label={intl.formatMessage(messages.callbackUrl)}
            value={callbackUrl}
          />
        ) : null}
      </Collapsible>
    </div>
  )
}

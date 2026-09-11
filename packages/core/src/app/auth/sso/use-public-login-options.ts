'use client'

import { useMemo } from 'react'

import { useQuery } from '@apollo/client/react'

import { useCompactNodes } from '#cms/restore/use-compact-nodes.js'

import { PublicLoginOptionsQuery } from './operations.js'

export interface PublicProvider {
  providerId: string
  displayName: string
}

/** Sign-in methods the server offers to anyone: password on or off, plus the enabled identity providers. */
export function usePublicLoginOptions() {
  const { data, loading } = useQuery(PublicLoginOptionsQuery, {
    fetchPolicy: 'cache-and-network',
  })
  const nodes = useCompactNodes(data?.publicIdentityProviders?.nodes)
  return useMemo(() => {
    const providers: PublicProvider[] = nodes.flatMap((node) =>
      node.providerId
        ? [
            {
              providerId: node.providerId,
              displayName: node.displayName ?? node.providerId,
            },
          ]
        : [],
    )
    return {
      ready: !loading || Boolean(data),
      passwordSignInEnabled: data?.loginOptions?.passwordSignInEnabled ?? true,
      passkeySignInEnabled: data?.loginOptions?.passkeySignInEnabled ?? true,
      providers,
    }
  }, [data, loading, nodes])
}

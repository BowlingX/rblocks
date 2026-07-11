'use client'

import { type ReactNode, createContext, use } from 'react'

import { DEFAULT_ASSET_PROXY_BASE } from './proxy-url.js'

const AssetProxyBaseContext = createContext<string>(DEFAULT_ASSET_PROXY_BASE)

export function AssetProxyBaseProvider({
  base,
  children,
}: {
  base?: string
  children: ReactNode
}) {
  return (
    <AssetProxyBaseContext value={base ?? DEFAULT_ASSET_PROXY_BASE}>
      {children}
    </AssetProxyBaseContext>
  )
}

export function useAssetProxyBase(): string {
  return use(AssetProxyBaseContext)
}

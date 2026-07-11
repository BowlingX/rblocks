import type { ReactNode } from 'react'

import type { Mark } from '@tiptap/pm/model'

import type { AssetDeliveryRaw } from '#fields/asset/types.js'

interface AssetLinkMarkProps {
  mark: Mark
  children?: ReactNode
}

/**
 * Resolver-free asset link rendering: a classed span so auth-gated proxy
 * URLs never leak into static or preview output.
 */
export function createAssetLinkPlaceholderRenderer(className?: string) {
  return function AssetLinkPlaceholderRenderer({
    children,
  }: AssetLinkMarkProps) {
    return <span className={className}>{children}</span>
  }
}

export function createAssetLinkMarkRenderer(
  byId: Map<string, AssetDeliveryRaw>,
  className?: string,
) {
  return function AssetLinkMarkRenderer({
    mark,
    children,
  }: AssetLinkMarkProps) {
    const id = mark.attrs['id'] as string | null
    const raw = id ? byId.get(id) : undefined
    if (!raw?.downloadUrl) return <>{children}</>
    return (
      <a className={className} href={raw.downloadUrl} download>
        {children}
      </a>
    )
  }
}

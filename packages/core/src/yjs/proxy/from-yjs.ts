import * as Y from 'yjs'

import type { InternalProxyConfig, ProxyConfig, YMapProxy } from './types.js'

import { RichText } from './richtext.js'
import { createYArrayProxy } from './yarray-proxy.js'
import { createYMapProxy as createInternalYMapProxy } from './ymap-proxy.js'

const richtextCache = new WeakMap<Y.XmlFragment, RichText>()
const internalConfigCache = new WeakMap<ProxyConfig, InternalProxyConfig>()

function asInternalConfig(config: ProxyConfig): InternalProxyConfig {
  const cached = internalConfigCache.get(config)
  if (cached) return cached

  const internal: InternalProxyConfig = {
    ...config,
    fromYjs: (value) => fromYjs(value, internal),
  }
  internalConfigCache.set(config, internal)
  return internal
}

function fromYjs(value: unknown, config: InternalProxyConfig): unknown {
  if (value instanceof Y.XmlFragment) {
    let rt = richtextCache.get(value)
    if (!rt) {
      rt = new RichText(value, config.richTextRenderer)
      richtextCache.set(value, rt)
    }
    return rt
  }

  if (value instanceof Y.Map) {
    return createInternalYMapProxy(value, config)
  }

  if (value instanceof Y.Array) {
    return createYArrayProxy(value, config)
  }

  return value
}

/**
 * Public entry point: wraps a Y.Map in a proxy and threads an internal
 * materializer through the config so child Y.Map / Y.Array / Y.XmlFragment
 * values resolve back to proxies / RichText without circular module imports.
 */
export function createYMapProxy<T extends Record<string, unknown>>(
  ymap: Y.Map<unknown>,
  config: ProxyConfig,
): YMapProxy<T> {
  return createInternalYMapProxy<T>(ymap, asInternalConfig(config))
}

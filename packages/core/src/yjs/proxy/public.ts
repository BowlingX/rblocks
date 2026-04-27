import type * as Y from 'yjs'

import type { ProxyConfig, YMapProxy } from './types.js'

import { buildMaterializeContext } from './materialize.js'
import { createYMap } from './ymap-proxy.js'

/**
 * Public entry point: wraps a Y.Map in a proxy and threads a materializer
 * through the context so child Y.Map / Y.Array / Y.XmlFragment values resolve
 * back to proxies / RichText without circular module imports.
 */
export function createYMapProxy<T extends Record<string, unknown>>(
  ymap: Y.Map<unknown>,
  config: ProxyConfig,
): YMapProxy<T> {
  return createYMap<T>(ymap, buildMaterializeContext(config))
}

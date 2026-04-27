import * as Y from 'yjs'

import type { MaterializeContext, ProxyConfig } from './types.js'

import { RichText } from './richtext.js'
import { createYArray } from './yarray-proxy.js'
import { createYMap } from './ymap-proxy.js'

const richtextCache = new WeakMap<Y.XmlFragment, RichText>()

export function buildMaterializeContext(
  config: ProxyConfig,
): MaterializeContext {
  const ctx: MaterializeContext = {
    ...config,
    materialize: (value) => {
      if (value instanceof Y.XmlFragment) {
        let rt = richtextCache.get(value)
        if (!rt) {
          rt = new RichText(value, ctx.richTextRenderer)
          richtextCache.set(value, rt)
        }
        return rt
      }

      if (value instanceof Y.Map) {
        return createYMap(value, ctx)
      }

      if (value instanceof Y.Array) {
        return createYArray(value, ctx)
      }

      return value
    },
  }
  return ctx
}

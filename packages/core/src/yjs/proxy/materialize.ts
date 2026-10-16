import * as Y from 'yjs'

import type { MaterializeContext, ProxyConfig } from './types.js'

import { createListProxy } from './list-proxy.js'
import { repairListsOf } from './list-repair.js'
import { isListContainer } from './list.js'
import { RichText } from './richtext.js'
import { createYMap } from './ymap-proxy.js'

const richtextCache = new WeakMap<Y.XmlFragment, RichText>()

export function buildMaterializeContext(config: ProxyConfig) {
  repairListsOf(config.doc)
  const ctx: MaterializeContext = {
    ...config,
    materialize: (value, itemId) => {
      if (value instanceof Y.XmlFragment) {
        let rt = richtextCache.get(value)
        if (!rt) {
          rt = new RichText(value, ctx.richTextRenderer)
          richtextCache.set(value, rt)
        }
        return rt
      }

      if (isListContainer(value)) {
        return createListProxy(value, ctx)
      }

      if (value instanceof Y.Map) {
        return createYMap(value, ctx, itemId)
      }

      return value
    },
  }
  return ctx
}

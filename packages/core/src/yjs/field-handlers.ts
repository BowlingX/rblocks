import * as Y from 'yjs'

import type {
  BaseFieldMeta,
  YjsFieldHandler,
  YjsFieldType,
} from '#schema/types.js'

const handlers: Record<YjsFieldType, YjsFieldHandler> = {
  xmlFragment: {
    init: () => new Y.XmlFragment(),
    isMatch: (value): value is Y.XmlFragment => value instanceof Y.XmlFragment,
  },
}

export const yjsFieldHandler = (meta: BaseFieldMeta | undefined) =>
  meta?.yjs ? handlers[meta.yjs] : undefined

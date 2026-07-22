import type * as Y from 'yjs'

import { Extension } from '@tiptap/core'
import { ySyncPlugin } from '@tiptap/y-tiptap'

import type { FragmentMapping } from './prebuilt-fragment-doc.js'

interface ReadonlySyncOptions {
  fragment: Y.XmlFragment
  mapping: FragmentMapping
}

export const ReadonlySync = Extension.create<ReadonlySyncOptions>({
  name: 'readonlySync',
  priority: 1000,

  addOptions() {
    return {
      fragment: null as unknown as Y.XmlFragment,
      mapping: null as unknown as FragmentMapping,
    }
  },

  addProseMirrorPlugins() {
    const { fragment, mapping } = this.options
    return [ySyncPlugin(fragment, { mapping })]
  },
})

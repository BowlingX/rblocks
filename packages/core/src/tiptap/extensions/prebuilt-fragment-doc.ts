import type { Content } from '@tiptap/core'
import type * as Y from 'yjs'

import { Extension } from '@tiptap/core'
import { initProseMirrorDoc, ySyncPlugin } from '@tiptap/y-tiptap'

export type FragmentMapping = NonNullable<
  NonNullable<Parameters<typeof ySyncPlugin>[1]>['mapping']
>

interface PrebuiltFragmentDocOptions {
  fragment: Y.XmlFragment
  mapping: FragmentMapping
}

export const PrebuiltFragmentDoc = Extension.create<PrebuiltFragmentDocOptions>(
  {
    name: 'prebuiltFragmentDoc',

    addOptions() {
      return {
        fragment: null as unknown as Y.XmlFragment,
        mapping: null as unknown as FragmentMapping,
      }
    },

    onBeforeCreate() {
      const { fragment, mapping } = this.options
      if (fragment.length === 0) return
      const { doc, mapping: built } = initProseMirrorDoc(
        fragment,
        this.editor.schema,
      )
      for (const [key, node] of built) mapping.set(key, node)
      this.editor.options.content = doc as unknown as Content
    },
  },
)

import type { ReactNode } from 'react'

import { yXmlFragmentToProseMirrorRootNode } from 'y-prosemirror'
import * as Y from 'yjs'

import { getPmSchema } from './pm-schema.js'

const RICH_TEXT_SYMBOL = Symbol('_blocks_richtext')

const PLACEHOLDER_REF_KEY = '_$blocksRef'

export const PLACEHOLDER_REF_KEY_NAME = PLACEHOLDER_REF_KEY

export interface RichTextPlaceholder {
  type: 'doc'
  [PLACEHOLDER_REF_KEY]?: string
}

export const RICH_TEXT_PLACEHOLDER: RichTextPlaceholder = {
  type: 'doc',
}

export function isRichTextPlaceholder(
  value: unknown,
): value is RichTextPlaceholder {
  if (value === null || typeof value !== 'object') return false
  const obj = value as Record<string, unknown>
  return (
    obj['type'] === 'doc' &&
    !Array.isArray(obj['content']) &&
    PLACEHOLDER_REF_KEY in obj
  )
}

export function getPlaceholderRef(value: unknown): string | null {
  if (
    value !== null &&
    typeof value === 'object' &&
    PLACEHOLDER_REF_KEY in (value as Record<string, unknown>)
  ) {
    const ref = (value as Record<string, unknown>)[PLACEHOLDER_REF_KEY]
    return typeof ref === 'string' ? ref : null
  }
  return null
}

export type RichTextRenderer = (fragment: Y.XmlFragment) => ReactNode

export class RichText {
  readonly [RICH_TEXT_SYMBOL] = true
  readonly #fragment: Y.XmlFragment
  readonly #renderer: RichTextRenderer | null = null

  constructor(fragment: Y.XmlFragment, renderer?: RichTextRenderer) {
    this.#fragment = fragment
    this.#renderer = renderer ?? null
  }

  get fragment(): Y.XmlFragment {
    return this.#fragment
  }

  toReactNode() {
    if (!this.#renderer) {
      return this.#fragment.toString()
    }
    return this.#renderer(this.#fragment)
  }

  toString() {
    return this.#fragment.toString()
  }

  get isEmpty() {
    return this.#fragment.length === 0
  }

  toJSON() {
    return RICH_TEXT_PLACEHOLDER
  }

  toJSONContent() {
    const node = yXmlFragmentToProseMirrorRootNode(
      this.#fragment,
      getPmSchema(),
    )
    return node.toJSON() as Record<string, unknown>
  }
}

export function isRichText(value: unknown): value is RichText {
  return (
    value !== null && typeof value === 'object' && RICH_TEXT_SYMBOL in value
  )
}

import { describe, expect, it } from 'vitest'

import { editorContentFrom, isProseMirrorJson } from './json.js'

describe('editorContentFrom', () => {
  it('withholds anything the editor cannot seed a cursor into', () => {
    expect(editorContentFrom({ type: 'doc' })).toBeUndefined()
    expect(editorContentFrom({ type: 'doc', content: [] })).toBeUndefined()
    expect(editorContentFrom({ type: 'paragraph' })).toBeUndefined()
    expect(editorContentFrom('text')).toBeUndefined()
    expect(editorContentFrom(null)).toBeUndefined()
  })

  it('passes a doc that already holds blocks through untouched', () => {
    const value = { type: 'doc', content: [{ type: 'paragraph' }] }
    expect(editorContentFrom(value)).toBe(value)
  })

  it('leaves an empty doc valid for everything else', () => {
    // The Yjs proxy reads a bare doc as "new field, mint a fragment", so the
    // shared guard must keep accepting it.
    expect(isProseMirrorJson({ type: 'doc' })).toBe(true)
  })
})

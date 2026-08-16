import { ASSET_ALT_MAX_LENGTH } from '@rblocks/core/fields'
import { describe, expect, it } from 'vitest'

import type { RichTextSchemaConstraint } from '../registry/richtext-constraints.js'

import { linkedDoc as linked } from './__fixtures__/pm.js'
import { richTextProblems } from './richtext-check.js'

const AUTO: RichTextSchemaConstraint = { path: 'body', features: 'auto' }

function doc(...content: unknown[]) {
  return { type: 'doc', content }
}

function paragraph(text: string) {
  return { type: 'paragraph', content: [{ type: 'text', text }] }
}

describe('richTextProblems', () => {
  it('accepts an ordinary document against an unrestricted field', () => {
    expect(richTextProblems(doc(paragraph('hello')), AUTO)).toEqual([])
  })

  it('accepts a doc with no blocks as the empty field', () => {
    // What `field.richtext()` defaults to, and what every other layer reads as
    // empty; refusing it left an agent no way to clear a field.
    for (const constraint of [
      AUTO,
      { path: 'body', features: 'auto', singleBlock: { tag: 'heading' } },
      { path: 'body', features: 'auto', singleBlock: { tag: 'inline' } },
    ] satisfies RichTextSchemaConstraint[]) {
      expect(richTextProblems({ type: 'doc' }, constraint)).toEqual([])
      expect(
        richTextProblems({ type: 'doc', content: [] }, constraint),
      ).toEqual([])
    }
  })

  it('still rejects a doc whose blocks do not fit the field', () => {
    expect(richTextProblems(doc({ type: 'nope' }), AUTO).join(' ')).toContain(
      "does not fit this field's schema",
    )
  })

  it('rejects a value that is not ProseMirror JSON', () => {
    expect(richTextProblems('just a string', AUTO)).toHaveLength(1)
  })

  it('rejects a heading level outside 1 to 6', () => {
    const value = doc({
      type: 'heading',
      attrs: { level: 7 },
      content: [{ type: 'text', text: 'x' }],
    })
    expect(richTextProblems(value, AUTO).join(' ')).toContain('out of range')
  })

  it('accepts a heading that omits the level, which the schema defaults to 1', () => {
    // Rejecting an absent level would refuse a document the field's own schema
    // accepts, and blame the caller for a level they never set.
    const value = doc({
      type: 'heading',
      content: [{ type: 'text', text: 'x' }],
    })
    expect(richTextProblems(value, AUTO)).toEqual([])
  })

  it('still rejects an explicit null level, which stores a level-less heading', () => {
    const value = doc({
      type: 'heading',
      attrs: { level: null },
      content: [{ type: 'text', text: 'x' }],
    })
    expect(richTextProblems(value, AUTO).join(' ')).toContain('out of range')
  })

  it('rejects a plain image node, which bypasses the asset library', () => {
    const value = doc({ type: 'image', attrs: { src: 'https://x/y.png' } })
    expect(richTextProblems(value, AUTO).join(' ')).toContain('asset library')
  })

  it('rejects an asset node in a field that does not enable assets', () => {
    const value = doc({
      type: 'asset',
      attrs: { id: 'a1', kind: 'image' },
    })
    expect(richTextProblems(value, AUTO).join(' ')).toContain(
      'does not enable assets',
    )
  })

  it('allows an asset node once the field enables assets', () => {
    const constraint: RichTextSchemaConstraint = {
      path: 'body',
      features: 'auto',
      assetKinds: 'any',
    }
    const value = doc({ type: 'asset', attrs: { id: 'a1', kind: 'image' } })
    expect(richTextProblems(value, constraint)).toEqual([])
  })

  it('reports per-placement attributes the renderer would silently drop', () => {
    const assets: RichTextSchemaConstraint = {
      path: 'body',
      features: 'auto',
      assetKinds: 'any',
    }
    const withAttrs = (attrs: Record<string, unknown>) =>
      richTextProblems(
        doc({ type: 'asset', attrs: { id: 'a1', kind: 'image', ...attrs } }),
        assets,
      ).join(' ')

    expect(withAttrs({ priority: 'yes' })).toContain('priority')
    expect(withAttrs({ alt: 42 })).toContain('alt')
    expect(
      withAttrs({ image: { crop: { x: 5, y: 0, width: 1, height: 1 } } }),
    ).toContain('image')
    expect(withAttrs({ image: { nope: 1 } })).toContain('image')

    // The same cap the asset field enforces; a node reaches no other schema.
    expect(withAttrs({ alt: 'x'.repeat(ASSET_ALT_MAX_LENGTH + 1) })).toContain(
      'alt',
    )
    expect(withAttrs({ alt: 'x'.repeat(ASSET_ALT_MAX_LENGTH) })).toBe('')

    // A cleared flag is stored as null, which the editor itself writes.
    expect(withAttrs({ alt: null, priority: null, image: null })).toBe('')
    expect(
      withAttrs({ alt: 'A goat', priority: true, image: { rotate: 90 } }),
    ).toBe('')
  })

  it('rejects several blocks in a single-block field', () => {
    const constraint: RichTextSchemaConstraint = {
      path: 'label',
      features: 'auto',
      singleBlock: { tag: 'paragraph' },
    }
    const problems = richTextProblems(
      doc(paragraph('one'), paragraph('two')),
      constraint,
    )
    expect(problems.join(' ')).toContain("does not fit this field's schema")
  })

  it('rejects a heading in a field whose features exclude it', () => {
    const constraint: RichTextSchemaConstraint = {
      path: 'body',
      features: ['bold', 'italic'],
    }
    const value = doc({
      type: 'heading',
      attrs: { level: 2 },
      content: [{ type: 'text', text: 'nope' }],
    })
    expect(richTextProblems(value, constraint)).not.toEqual([])
  })

  it('accepts the full attribute set a stored link mark carries', () => {
    const value = linked({
      kind: 'external',
      document: null,
      asset: null,
      href: 'https://example.dev',
      target: '_self',
      query: null,
      anchor: null,
      download: null,
    })
    expect(richTextProblems(value, AUTO)).toEqual([])
  })

  it('rejects an external link whose href is not a safe location', () => {
    const problems = richTextProblems(
      linked({ kind: 'external', href: 'javascript:alert(1)' }),
      AUTO,
    )
    expect(problems.join(' ')).toContain('link mark')
  })

  it('rejects an unknown link kind', () => {
    expect(richTextProblems(linked({ kind: 'page' }), AUTO)).not.toEqual([])
  })

  it('accepts a stored document marker but not a bare row id', () => {
    const marker = {
      $link: true,
      id: crypto.randomUUID(),
      slugPath: 'about',
    }
    expect(
      richTextProblems(linked({ kind: 'document', document: marker }), AUTO),
    ).toEqual([])
    expect(
      richTextProblems(
        linked({ kind: 'document', document: crypto.randomUUID() }),
        AUTO,
      ),
    ).not.toEqual([])
  })

  it('accepts an asset link where the field enables assets', () => {
    const constraint: RichTextSchemaConstraint = {
      path: 'body',
      features: 'auto',
      assetKinds: 'any',
    }
    const value = linked({
      kind: 'asset',
      asset: { $asset: true, id: crypto.randomUUID(), kind: 'image' },
    })
    expect(richTextProblems(value, constraint)).toEqual([])
  })

  it('reports only the features gate for a schema-valid link the field disables', () => {
    // One message, not two: the mark is in the schema, so only the gate rejects it.
    const constraint: RichTextSchemaConstraint = {
      path: 'body',
      features: ['bold'],
    }
    const problems = richTextProblems(
      linked({ kind: 'external', href: 'https://example.dev' }),
      constraint,
    )
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('does not enable links')
  })

  it('rejects a per-placement image edit where the field disables it', () => {
    const constraint: RichTextSchemaConstraint = {
      path: 'body',
      features: 'auto',
      assetKinds: 'any',
      imageEdit: false,
    }
    const value = doc({
      type: 'asset',
      attrs: { id: crypto.randomUUID(), image: { smartFocus: true } },
    })
    expect(richTextProblems(value, constraint).join(' ')).toContain(
      'per-placement image edits',
    )
  })
})

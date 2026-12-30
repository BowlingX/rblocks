import { type Editor, getSchema } from '@tiptap/core'
import { describe, expect, it } from 'vitest'

import { DisposableEditor } from '#tiptap/__fixtures__/disposable-editor.js'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'

import { buildExtensions, resolveEnabledFeatures } from './extensions.js'

const ALL_KEYS = [
  'bold',
  'italic',
  'strike',
  'code',
  'highlight',
  'blockquote',
  'codeBlock',
  'bulletList',
  'orderedList',
  'heading',
  'textAlign',
] as const

/** Whether the editor's own key handlers take Return, as ProseMirror asks them on iOS and Android after the browser split the block. */
function pressEnter({ view }: Editor) {
  const event = new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13 })
  return view.someProp('handleKeyDown', (handle) => handle(view, event))
}

describe('resolveEnabledFeatures', () => {
  it('enables every feature for "auto"', () => {
    const f = resolveEnabledFeatures('auto')
    for (const key of ALL_KEYS) expect(f[key]).toBe(true)
  })

  it('enables every feature when no value is provided', () => {
    const f = resolveEnabledFeatures()
    for (const key of ALL_KEYS) expect(f[key]).toBe(true)
  })

  it('disables every feature for an empty array', () => {
    const f = resolveEnabledFeatures([])
    for (const key of ALL_KEYS) expect(f[key]).toBe(false)
  })

  it('only enables explicitly listed mark atoms', () => {
    const f = resolveEnabledFeatures(['bold', 'italic'])
    expect(f.bold).toBe(true)
    expect(f.italic).toBe(true)
    expect(f.strike).toBe(false)
    expect(f.code).toBe(false)
    expect(f.heading).toBe(false)
    expect(f.textAlign).toBe(false)
  })

  it('maps any align atom to textAlign', () => {
    expect(resolveEnabledFeatures(['alignLeft']).textAlign).toBe(true)
    expect(resolveEnabledFeatures(['alignJustify']).textAlign).toBe(true)
  })

  it('maps "tags" to heading', () => {
    const f = resolveEnabledFeatures(['tags'])
    expect(f.heading).toBe(true)
    expect(f.bold).toBe(false)
  })

  it('flattens grouped entries', () => {
    const f = resolveEnabledFeatures([['alignLeft', 'alignCenter']])
    expect(f.textAlign).toBe(true)
  })

  it('ignores separators', () => {
    const f = resolveEnabledFeatures(['separator', 'bold'])
    expect(f.bold).toBe(true)
    expect(f.italic).toBe(false)
  })

  it('enables list nodes from list-group atoms', () => {
    const f = resolveEnabledFeatures([['bulletList', 'orderedList']])
    expect(f.bulletList).toBe(true)
    expect(f.orderedList).toBe(true)
    expect(f.heading).toBe(false)
  })
})

describe('buildExtensions', () => {
  it('keeps the heading node for a heading single block without the tags feature', () => {
    const schema = getSchema(
      buildExtensions({
        singleBlock: { tag: 'heading' },
        features: resolveEnabledFeatures(['bold', 'italic']),
      }),
    )
    expect(schema.nodes['heading']).toBeDefined()
  })

  it.each([
    { tag: 'paragraph' },
    { tag: 'heading' },
    { tag: 'inline' },
  ] as const)(
    'handles Return in a single $tag and keeps its text',
    (singleBlock) => {
      using editor = new DisposableEditor({
        extensions: buildExtensions({ singleBlock }),
      })
      editor.commands.insertContent('Hello world')
      editor.commands.setTextSelection(6)

      expect(pressEnter(editor)).toBe(true)
      expect(editor.getText()).toBe('Hello world')
      expect(editor.state.selection.from).toBe(6)
    },
  )

  it('splits a paragraph at Return where the field takes several blocks', () => {
    using editor = new DisposableEditor({
      extensions: buildExtensions(),
      content: '<p>Hello world</p>',
    })
    editor.commands.setTextSelection(6)

    expect(pressEnter(editor)).toBe(true)
    expect(editor.state.doc.childCount).toBe(2)
  })

  it('wraps a selected asset in a list item', () => {
    using editor = new DisposableEditor({
      extensions: buildExtensions(),
      content: pm.doc(pm.asset('asset-1')),
    })
    editor.commands.setNodeSelection(0)

    expect(editor.commands.toggleBulletList()).toBe(true)
    expect(editor.getJSON().content?.[0]).toMatchObject({
      type: 'bulletList',
      content: [{ type: 'listItem', content: [{ type: 'asset' }] }],
    })
  })

  it('renders only the known alignments a collaborator stored', () => {
    const paragraph = (textAlign: string) => ({
      type: 'paragraph',
      attrs: { textAlign },
      content: [{ type: 'text', text: textAlign }],
    })
    using editor = new DisposableEditor({
      extensions: buildExtensions(),
      content: {
        type: 'doc',
        content: [paragraph('center'), paragraph('center; color: red')],
      },
    })

    expect(editor.view.dom.innerHTML).toContain(
      '<p style="text-align: center;">center</p>',
    )
    expect(editor.view.dom.innerHTML).toContain('<p>center; color: red</p>')
  })

  it('registers no node views without a node view extension', () => {
    using editor = new DisposableEditor({ extensions: buildExtensions() })

    expect(Object.keys(editor.extensionManager.nodeViews)).toEqual([])
  })

  it('does not append a trailing paragraph after a non-paragraph last node', () => {
    using editor = new DisposableEditor({
      extensions: buildExtensions(),
      content: '<ul><li>one</li></ul>',
    })
    editor.commands.setTextSelection(3)
    editor.commands.insertContent('two')

    expect(editor.getJSON().content?.at(-1)?.type).toBe('bulletList')
  })

  it('keeps a deleted trailing empty paragraph deleted', () => {
    using editor = new DisposableEditor({
      extensions: buildExtensions(),
      content: '<ul><li>one</li></ul><p></p>',
    })
    const end = editor.state.doc.content.size
    editor.commands.deleteRange({ from: end - 2, to: end })

    expect(editor.getJSON().content?.at(-1)?.type).toBe('bulletList')
  })
})

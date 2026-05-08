import { describe, expect, expectTypeOf, it } from 'vitest'

import type {
  RichTextToolbarAtomFor,
  RichTextToolbarEntryFor,
  RichTextToolbarGroupFor,
  ValidateRichTextToolbar,
} from './types.js'

import { field } from './fields.js'

type IsValid<T extends readonly unknown[]> =
  ValidateRichTextToolbar<T> extends T ? true : false

describe('RichTextToolbarAtomFor', () => {
  it('narrows by singleBlock mode', () => {
    expectTypeOf<'bold'>().toExtend<RichTextToolbarAtomFor<undefined>>()
    expectTypeOf<'bulletList'>().toExtend<RichTextToolbarAtomFor<undefined>>()
    expectTypeOf<'heading'>().toExtend<RichTextToolbarAtomFor<undefined>>()
    expectTypeOf<'separator'>().toExtend<RichTextToolbarAtomFor<undefined>>()

    expectTypeOf<'bold'>().toExtend<RichTextToolbarAtomFor<{ tag: 'inline' }>>()
    expectTypeOf<'separator'>().toExtend<
      RichTextToolbarAtomFor<{ tag: 'inline' }>
    >()
    expectTypeOf<'alignLeft'>().not.toExtend<
      RichTextToolbarAtomFor<{ tag: 'inline' }>
    >()
    expectTypeOf<'bulletList'>().not.toExtend<
      RichTextToolbarAtomFor<{ tag: 'inline' }>
    >()
    expectTypeOf<'heading'>().not.toExtend<
      RichTextToolbarAtomFor<{ tag: 'inline' }>
    >()

    expectTypeOf<'alignLeft'>().toExtend<
      RichTextToolbarAtomFor<{ tag: 'paragraph' }>
    >()
    expectTypeOf<'bulletList'>().not.toExtend<
      RichTextToolbarAtomFor<{ tag: 'paragraph' }>
    >()
    expectTypeOf<'heading'>().not.toExtend<
      RichTextToolbarAtomFor<{ tag: 'paragraph' }>
    >()

    expectTypeOf<'heading'>().toExtend<
      RichTextToolbarAtomFor<{ tag: 'heading' }>
    >()
    expectTypeOf<'alignLeft'>().toExtend<
      RichTextToolbarAtomFor<{ tag: 'heading' }>
    >()
    expectTypeOf<'bulletList'>().not.toExtend<
      RichTextToolbarAtomFor<{ tag: 'heading' }>
    >()
  })
})

describe('RichTextToolbarGroupFor', () => {
  it('accepts homogeneous align and list groups', () => {
    expectTypeOf<readonly ['alignLeft', 'alignRight']>().toExtend<
      RichTextToolbarGroupFor<undefined>
    >()
    expectTypeOf<readonly ['bulletList', 'orderedList']>().toExtend<
      RichTextToolbarGroupFor<undefined>
    >()
    expectTypeOf<readonly ['alignLeft']>().toExtend<
      RichTextToolbarGroupFor<undefined>
    >()
  })

  it('rejects mixed-family groups', () => {
    expectTypeOf<readonly ['alignLeft', 'bulletList']>().not.toExtend<
      RichTextToolbarGroupFor<undefined>
    >()
  })

  it('rejects mark and block groups', () => {
    expectTypeOf<readonly ['bold', 'italic']>().not.toExtend<
      RichTextToolbarGroupFor<undefined>
    >()
    expectTypeOf<readonly ['blockquote', 'codeBlock']>().not.toExtend<
      RichTextToolbarGroupFor<undefined>
    >()
  })

  it('rejects list groups in paragraph mode', () => {
    expectTypeOf<readonly ['bulletList']>().not.toExtend<
      RichTextToolbarGroupFor<{ tag: 'paragraph' }>
    >()
  })
})

describe('RichTextToolbarEntryFor', () => {
  it('accepts atoms and groups at the top level', () => {
    expectTypeOf<'bold'>().toExtend<RichTextToolbarEntryFor<undefined>>()
    expectTypeOf<'separator'>().toExtend<RichTextToolbarEntryFor<undefined>>()
    expectTypeOf<readonly ['alignLeft', 'alignRight']>().toExtend<
      RichTextToolbarEntryFor<undefined>
    >()
  })
})

describe('ValidateRichTextToolbar', () => {
  it('passes through valid configurations', () => {
    expectTypeOf<
      IsValid<readonly ['bold', 'italic', 'separator', 'heading']>
    >().toEqualTypeOf<true>()
    expectTypeOf<IsValid<readonly ['alignLeft']>>().toEqualTypeOf<true>()
    expectTypeOf<
      IsValid<readonly [readonly ['alignLeft', 'alignRight']]>
    >().toEqualTypeOf<true>()
    expectTypeOf<
      IsValid<
        readonly [
          'bold',
          readonly ['alignLeft', 'alignRight'],
          readonly ['bulletList', 'orderedList'],
          'heading',
        ]
      >
    >().toEqualTypeOf<true>()
  })

  it('rejects multiple top-level align atoms', () => {
    expectTypeOf<
      IsValid<readonly ['alignLeft', 'alignRight']>
    >().toEqualTypeOf<false>()
  })

  it('rejects multiple top-level list atoms', () => {
    expectTypeOf<
      IsValid<readonly ['bulletList', 'orderedList']>
    >().toEqualTypeOf<false>()
  })

  it('rejects atom following a same-family group', () => {
    expectTypeOf<
      IsValid<readonly [readonly ['alignLeft', 'alignRight'], 'alignCenter']>
    >().toEqualTypeOf<false>()
    expectTypeOf<
      IsValid<readonly ['alignCenter', readonly ['alignLeft', 'alignRight']]>
    >().toEqualTypeOf<false>()
  })

  it('rejects two same-family groups at top level', () => {
    expectTypeOf<
      IsValid<
        readonly [
          readonly ['alignLeft', 'alignRight'],
          readonly ['alignCenter', 'alignJustify'],
        ]
      >
    >().toEqualTypeOf<false>()
  })

  it('allows align and list to coexist at top level', () => {
    expectTypeOf<
      IsValid<
        readonly [
          readonly ['alignLeft', 'alignRight'],
          readonly ['bulletList', 'orderedList'],
        ]
      >
    >().toEqualTypeOf<true>()
  })
})

describe('field.richtext toolbar', () => {
  it('accepts a valid mixed toolbar', () => {
    const schema = field.richtext({
      toolbar: ['bold', 'italic', ['alignLeft', 'alignRight'], 'heading'],
    })
    expect(schema).toBeDefined()
  })

  it('accepts a single align atom', () => {
    const schema = field.richtext({ toolbar: ['alignLeft'] })
    expect(schema).toBeDefined()
  })

  it('accepts atoms, groups, and explicit separators', () => {
    const schema = field.richtext({
      toolbar: [
        'bold',
        'separator',
        ['alignLeft', 'alignRight'],
        ['bulletList', 'orderedList'],
      ],
    })
    expect(schema).toBeDefined()
  })

  it('rejects multiple top-level same-family atoms', () => {
    // @ts-expect-error duplicate align at top level (validator guard)
    const a = field.richtext({ toolbar: ['alignLeft', 'alignRight'] })
    // @ts-expect-error duplicate list at top level (validator guard)
    const b = field.richtext({ toolbar: ['bulletList', 'orderedList'] })
    expect(a).toBeDefined()
    expect(b).toBeDefined()
  })

  it('rejects mark and mixed-family groups', () => {
    const a = field.richtext({
      // @ts-expect-error marks cannot be grouped
      toolbar: [['bold', 'italic']],
    })
    const b = field.richtext({
      // @ts-expect-error mixed-family group
      toolbar: [['bold', 'bulletList']],
    })
    expect(a).toBeDefined()
    expect(b).toBeDefined()
  })

  it('rejects out-of-mode atoms', () => {
    const schema = field.richtext({
      singleBlock: { tag: 'paragraph' },
      // @ts-expect-error list group not allowed in paragraph mode
      toolbar: [['bulletList']],
    })
    expect(schema).toBeDefined()
  })
})

import { describe, expect, expectTypeOf, it } from 'vitest'

import type {
  RichTextFieldMeta,
  RichTextToolbarAtomFor,
  RichTextToolbarEntryFor,
  RichTextToolbarGroupFor,
  ValidateRichTextToolbar,
} from './types.js'

import { field } from './fields/index.js'
import { getFieldMeta } from './schema-utils.js'

type IsValid<T extends readonly unknown[]> =
  ValidateRichTextToolbar<T> extends T ? true : false

describe('RichTextToolbarAtomFor', () => {
  it('narrows by singleBlock mode', () => {
    expectTypeOf<'bold'>().toExtend<RichTextToolbarAtomFor<undefined>>()
    expectTypeOf<'bulletList'>().toExtend<RichTextToolbarAtomFor<undefined>>()
    expectTypeOf<'tags'>().toExtend<RichTextToolbarAtomFor<undefined>>()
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
    expectTypeOf<'tags'>().not.toExtend<
      RichTextToolbarAtomFor<{ tag: 'inline' }>
    >()

    expectTypeOf<'alignLeft'>().toExtend<
      RichTextToolbarAtomFor<{ tag: 'paragraph' }>
    >()
    expectTypeOf<'bulletList'>().not.toExtend<
      RichTextToolbarAtomFor<{ tag: 'paragraph' }>
    >()
    expectTypeOf<'tags'>().not.toExtend<
      RichTextToolbarAtomFor<{ tag: 'paragraph' }>
    >()

    expectTypeOf<'tags'>().toExtend<
      RichTextToolbarAtomFor<{ tag: 'heading' }>
    >()
    expectTypeOf<'alignLeft'>().toExtend<
      RichTextToolbarAtomFor<{ tag: 'heading' }>
    >()
    expectTypeOf<'bulletList'>().not.toExtend<
      RichTextToolbarAtomFor<{ tag: 'heading' }>
    >()
  })

  it('never allows the removed asset block item', () => {
    expectTypeOf<'asset'>().not.toExtend<RichTextToolbarAtomFor<undefined>>()
    expectTypeOf<'asset'>().not.toExtend<
      RichTextToolbarAtomFor<{ tag: 'inline' }>
    >()
    expectTypeOf<'asset'>().not.toExtend<
      RichTextToolbarAtomFor<{ tag: 'paragraph' }>
    >()
    expectTypeOf<'asset'>().not.toExtend<
      RichTextToolbarAtomFor<{ tag: 'heading' }>
    >()
  })

  it('allows assetLink in every mode', () => {
    expectTypeOf<'assetLink'>().toExtend<RichTextToolbarAtomFor<undefined>>()
    expectTypeOf<'assetLink'>().toExtend<
      RichTextToolbarAtomFor<{ tag: 'inline' }>
    >()
    expectTypeOf<'assetLink'>().toExtend<
      RichTextToolbarAtomFor<{ tag: 'paragraph' }>
    >()
    expectTypeOf<'assetLink'>().toExtend<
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
      IsValid<readonly ['bold', 'italic', 'separator', 'tags']>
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
          'tags',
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

describe('field.richtext features', () => {
  it('accepts a valid mixed features list', () => {
    const schema = field.richtext({
      features: ['bold', 'italic', ['alignLeft', 'alignRight'], 'tags'],
    })
    expect(schema).toBeDefined()
  })

  it('accepts a single align atom', () => {
    const schema = field.richtext({ features: ['alignLeft'] })
    expect(schema).toBeDefined()
  })

  it('accepts atoms, groups, and explicit separators', () => {
    const schema = field.richtext({
      features: [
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
    const a = field.richtext({ features: ['alignLeft', 'alignRight'] })
    // @ts-expect-error duplicate list at top level (validator guard)
    const b = field.richtext({ features: ['bulletList', 'orderedList'] })
    expect(a).toBeDefined()
    expect(b).toBeDefined()
  })

  it('rejects mark and mixed-family groups', () => {
    const a = field.richtext({
      // @ts-expect-error marks cannot be grouped
      features: [['bold', 'italic']],
    })
    const b = field.richtext({
      // @ts-expect-error mixed-family group
      features: [['bold', 'bulletList']],
    })
    expect(a).toBeDefined()
    expect(b).toBeDefined()
  })

  it('rejects out-of-mode atoms', () => {
    const schema = field.richtext({
      singleBlock: { tag: 'paragraph' },
      // @ts-expect-error list group not allowed in paragraph mode
      features: [['bulletList']],
    })
    expect(schema).toBeDefined()
  })

  it('accepts the assetLink item and config in any mode', () => {
    const schema = field.richtext({
      features: ['bold', 'assetLink'],
      assets: {
        accept: ['image'],
        image: { widths: [640], transform: { build: () => 'q:80' } },
      },
    })
    const inlineSchema = field.richtext({
      singleBlock: { tag: 'inline' },
      features: ['bold', 'assetLink'],
      assets: { accept: ['other'] },
    })
    expect(schema).toBeDefined()
    expect(inlineSchema).toBeDefined()
  })

  it('serializes the assets transform into the meta', () => {
    const schema = field.richtext({
      assets: { image: { transform: { build: () => 'rs:fill:0:300' } } },
    })
    const meta = getFieldMeta(schema) as RichTextFieldMeta
    expect(meta.assets?.image?.transform).toBe('rs:fill:0:300')
  })

  it('rejects the removed asset block item everywhere', () => {
    const schema = field.richtext({
      // @ts-expect-error the asset block item is no longer a toolbar feature
      features: ['bold', 'asset'],
    })
    const singleBlockSchema = field.richtext({
      singleBlock: { tag: 'paragraph' },
      // @ts-expect-error the asset block item is no longer a toolbar feature
      features: ['asset'],
    })
    expect(schema).toBeDefined()
    expect(singleBlockSchema).toBeDefined()
  })
})

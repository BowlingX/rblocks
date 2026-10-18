import type { Ref } from 'react'

import { assertType, describe, expect, it, vi } from 'vitest'

import type { SchemaRegistry } from '#cms/document/types.js'

import { diagnostics } from '#observability'

import type { ComponentSchemaInput } from '../component.js'
import type { PropsOf } from '../type-utils.js'
import type { EditorAction } from './actions.js'
import type { KnobBindableField } from './numeric-paths.js'

import { defineComponent } from '../component.js'
import { field } from '../fields/index.js'
import { editorApi } from './api.js'

type SliderApi = { nextSlide(): void; previousSlide(): void }

const sliderProps = () =>
  field.object({
    autoplay: field.boolean({ label: 'Autoplay' }),
    interval: field.number({ label: 'Interval' }),
    layout: field.object({
      paddingTop: field.number(),
      title: field.string(),
    }),
  })

describe('ComponentEditorConfig typing', () => {
  it('infers writable props and api in action callbacks', () => {
    const schema = defineComponent({
      type: 'slider',
      props: sliderProps(),
      editor: {
        api: editorApi<SliderApi>(),
        overrideProps: { autoplay: false },
        actions: [
          {
            id: 'next',
            label: 'Next slide',
            run({ props, api }) {
              assertType<boolean>(props.autoplay)
              props.interval += 1
              api.nextSlide()
            },
            disabled: (props) => props.interval === 0,
          },
        ],
        spacing: [
          { field: 'interval', side: 'top' },
          { field: 'layout.paddingTop', side: 'bottom', placement: 'outside' },
        ],
      },
    })
    assertType<ComponentSchemaInput>(schema)
  })

  it('accepts static and props-derived action icons', () => {
    const schema = defineComponent({
      type: 'slider',
      props: sliderProps(),
      editor: {
        actions: [
          { id: 'static', label: 'Static', icon: 'pause', run: () => {} },
          {
            id: 'dynamic',
            label: 'Dynamic',
            icon: (props) => {
              assertType<boolean>(props.autoplay)
              // @ts-expect-error - icon props are read-only
              props.autoplay = false
              return props.autoplay ? 'pause' : 'play'
            },
            run: () => {},
          },
        ],
      },
    })
    assertType<ComponentSchemaInput>(schema)
  })

  it('rejects unknown props and api methods in actions', () => {
    const schema = defineComponent({
      type: 'slider',
      props: sliderProps(),
      editor: {
        api: editorApi<SliderApi>(),
        actions: [
          {
            id: 'broken',
            label: 'Broken',
            run({ props, api }) {
              // @ts-expect-error - unknown prop key
              props.missing = 1
              // @ts-expect-error - method not declared on the editor api
              api.shuffle()
            },
          },
        ],
      },
    })
    assertType<ComponentSchemaInput>(schema)
  })

  it('rejects api calls when no api is declared', () => {
    const schema = defineComponent({
      type: 'slider',
      props: sliderProps(),
      editor: {
        actions: [
          {
            id: 'no-api',
            label: 'No api',
            run({ api }) {
              // @ts-expect-error - schema declares no editor api
              api.nextSlide()
            },
          },
        ],
      },
    })
    assertType<ComponentSchemaInput>(schema)
  })

  it('rejects non-numeric and unknown knob field bindings', () => {
    expect(() =>
      defineComponent({
        type: 'slider',
        props: sliderProps(),
        editor: {
          spacing: [
            // @ts-expect-error - boolean field cannot bind to a spacing knob
            { field: 'autoplay', side: 'top' },
          ],
        },
      }),
    ).toThrow('must resolve to a number field')
    expect(() =>
      defineComponent({
        type: 'slider',
        props: sliderProps(),
        editor: {
          spacing: [
            // @ts-expect-error - nested string field cannot bind to a spacing knob
            { field: 'layout.title', side: 'top' },
          ],
        },
      }),
    ).toThrow('must resolve to a number field')
  })

  it('surfaces a literal error type when no numeric field exists', () => {
    type TextOnly = { title: string }
    assertType<KnobBindableField<TextOnly>>(
      'ERROR: no numeric field in this component schema can be bound to a spacing knob',
    )
  })

  it('rejects overrideProps values of the wrong type', () => {
    const schema = defineComponent({
      type: 'slider',
      props: sliderProps(),
      editor: {
        // @ts-expect-error - autoplay is boolean
        overrideProps: { autoplay: 'yes' },
      },
    })
    assertType<ComponentSchemaInput>(schema)
  })

  it('keeps schemas with editor config assignable to the erased registry', () => {
    const schema = defineComponent({
      type: 'slider',
      props: sliderProps(),
      editor: {
        api: editorApi<SliderApi>(),
        overrideProps: { autoplay: false },
        actions: [
          { id: 'next', label: 'Next', run: ({ api }) => api.nextSlide() },
        ],
        spacing: [{ field: 'interval', side: 'top' }],
      },
    })
    const registry = { slider: schema } satisfies SchemaRegistry
    assertType<SchemaRegistry>(registry)
  })

  it('erased actions accept plain record props', () => {
    const schema = defineComponent({
      type: 'slider',
      props: sliderProps(),
      editor: {
        actions: [{ id: 'noop', label: 'Noop', run: () => {} }],
      },
    })
    const erased: ComponentSchemaInput = schema
    const action = erased.editor?.actions?.[0]
    assertType<EditorAction<Record<string, unknown>> | undefined>(action)
  })

  it('injects editorApiRef into PropsOf only when an api is declared', () => {
    const withApi = defineComponent({
      type: 'slider',
      props: sliderProps(),
      editor: { api: editorApi<SliderApi>() },
    })
    const withoutApi = defineComponent({
      type: 'plain',
      props: sliderProps(),
    })
    assertType<Ref<SliderApi> | undefined>(
      {} as PropsOf<typeof withApi>['editorApiRef'],
    )
    // @ts-expect-error - no editorApiRef without a declared api
    assertType<unknown>({} as PropsOf<typeof withoutApi>['editorApiRef'])
  })
})

describe('validateEditorConfig', () => {
  it('throws on duplicate action ids', () => {
    expect(() =>
      defineComponent({
        type: 'dup',
        props: sliderProps(),
        editor: {
          actions: [
            { id: 'a', label: 'A', run: () => {} },
            { id: 'a', label: 'B', run: () => {} },
          ],
        },
      }),
    ).toThrow('Duplicate editor action id "a" in component "dup".')
  })

  it('throws when a knob field does not resolve to a number field', () => {
    expect(() =>
      defineComponent({
        type: 'bad-knob',
        props: field.object({ title: field.string() }) as never,
        editor: {
          spacing: [{ field: 'title', side: 'top' }],
        } as never,
      }),
    ).toThrow(
      'Spacing knob field "title" in component "bad-knob" must resolve to a number field.',
    )
  })

  it('warns when a knob field is shadowed by overrideProps', () => {
    const warn = vi.spyOn(diagnostics, 'warn').mockImplementation(() => {})
    defineComponent({
      type: 'shadowed',
      props: sliderProps(),
      editor: {
        overrideProps: { interval: 3 },
        spacing: [{ field: 'interval', side: 'top' }],
      },
    })
    expect(warn).toHaveBeenCalledWith(
      { component: 'shadowed', field: 'interval' },
      expect.stringContaining('shadowed by overrideProps'),
    )
    warn.mockRestore()
  })
})

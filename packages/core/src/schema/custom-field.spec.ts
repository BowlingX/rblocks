import { assertType, describe, it } from 'vitest'

import type { CustomControlProps } from '#ui/form/json-form/theme/custom-control-context.jsx'

import { defineCustomControls } from '#ui/form/json-form/theme/define-custom-controls.js'

import { createCustomField } from './custom-field.js'
import { field } from './fields/index.js'

function StringControl(_props: CustomControlProps<string>) {
  return null
}

function NumberControl(_props: CustomControlProps<number>) {
  return null
}

function StringArrayControl(_props: CustomControlProps<string[]>) {
  return null
}

function NullableStringControl(_props: CustomControlProps<string | null>) {
  return null
}

function StringControlWithOptions(
  _props: CustomControlProps<string, { min: number; max: number }>,
) {
  return null
}

function OptionalOptionsControl(
  _props: CustomControlProps<string, { theme?: string }>,
) {
  return null
}

const controls = defineCustomControls({
  stringControl: StringControl,
  numberControl: NumberControl,
  stringArrayControl: StringArrayControl,
  nullableStringControl: NullableStringControl,
  stringControlWithOptions: StringControlWithOptions,
  optionalOptionsControl: OptionalOptionsControl,
})

const customField = createCustomField<typeof controls>()

describe('createCustomField', () => {
  describe('string fields', () => {
    it('accepts a control with matching value type', () => {
      const result = customField(field.string(), {
        label: 'Test',
        control: { name: 'stringControl' },
      })
      assertType<ReturnType<typeof field.string>>(result)
    })

    it('rejects a control with incompatible value type', () => {
      const result = customField(field.string(), {
        label: 'Test',
        // @ts-expect-error - number control is not compatible with string field
        control: { name: 'numberControl' },
      })
      assertType<ReturnType<typeof field.string>>(result)
    })

    it('accepts labelPosition in meta', () => {
      const result = customField(field.string(), {
        label: 'Test',
        labelPosition: 'top',
        control: { name: 'stringControl' },
      })
      assertType<ReturnType<typeof field.string>>(result)
    })

    it('accepts a nullable control when field is nullable', () => {
      const schema = field.string().nullable()
      const result = customField(schema, {
        label: 'Test',
        control: { name: 'nullableStringControl' },
      })
      assertType<typeof schema>(result)
    })

    it('rejects a nullable control when field is not nullable', () => {
      const result = customField(field.string(), {
        label: 'Test',
        // @ts-expect-error - string | null control is not compatible with string field
        control: { name: 'nullableStringControl' },
      })
      assertType<ReturnType<typeof field.string>>(result)
    })
  })

  describe('number fields', () => {
    it('accepts a control with matching value type', () => {
      const result = customField(field.number(), {
        label: 'Test',
        control: { name: 'numberControl' },
      })
      assertType<ReturnType<typeof field.number>>(result)
    })

    it('rejects a control with incompatible value type', () => {
      const result = customField(field.number(), {
        label: 'Test',
        // @ts-expect-error - string control is not compatible with number field
        control: { name: 'stringControl' },
      })
      assertType<ReturnType<typeof field.number>>(result)
    })
  })

  describe('array fields', () => {
    it('accepts a control with matching value type', () => {
      const result = customField(field.array(field.string()), {
        label: 'Test',
        control: { name: 'stringArrayControl' },
      })
      assertType<
        ReturnType<typeof field.array<ReturnType<typeof field.string>>>
      >(result)
    })

    it('rejects a control with incompatible element type', () => {
      const result = customField(field.array(field.string()), {
        label: 'Test',
        // @ts-expect-error - string control is not compatible with string[] field
        control: { name: 'stringControl' },
      })
      assertType<
        ReturnType<typeof field.array<ReturnType<typeof field.string>>>
      >(result)
    })

    it('rejects a control with incompatible value type', () => {
      const result = customField(field.array(field.number()), {
        label: 'Test',
        // @ts-expect-error - string[] control is not compatible with number[] field
        control: { name: 'stringArrayControl' },
      })
      assertType<
        ReturnType<typeof field.array<ReturnType<typeof field.number>>>
      >(result)
    })
  })

  describe('control options', () => {
    it('requires options when control declares specific options type', () => {
      const result = customField(field.string(), {
        label: 'Test',
        control: {
          name: 'stringControlWithOptions',
          options: { min: 0, max: 100 },
        },
      })
      assertType<ReturnType<typeof field.string>>(result)
    })

    it('rejects missing options when control requires them', () => {
      const result = customField(field.string(), {
        label: 'Test',
        // @ts-expect-error - options are required for stringControlWithOptions
        control: { name: 'stringControlWithOptions' },
      })
      assertType<ReturnType<typeof field.string>>(result)
    })

    it('rejects options with wrong shape', () => {
      const result = customField(field.string(), {
        label: 'Test',
        control: {
          name: 'stringControlWithOptions',
          // @ts-expect-error - wrong option types
          options: { min: 'not a number', max: 100 },
        },
      })
      assertType<ReturnType<typeof field.string>>(result)
    })

    it('accepts optional options when control declares them optional', () => {
      const result = customField(field.string(), {
        label: 'Test',
        control: { name: 'optionalOptionsControl' },
      })
      assertType<ReturnType<typeof field.string>>(result)
      const themed = customField(field.string(), {
        control: { name: 'optionalOptionsControl', options: { theme: 'dark' } },
      })
      assertType<ReturnType<typeof field.string>>(themed)
    })

    it('does not require options for controls without specific options type', () => {
      const result = customField(field.string(), {
        label: 'Test',
        control: { name: 'stringControl' },
      })
      assertType<ReturnType<typeof field.string>>(result)
    })
  })

  describe('control name autocomplete', () => {
    it('rejects unknown control names', () => {
      const result = customField(field.string(), {
        label: 'Test',
        // @ts-expect-error - 'unknownControl' does not exist in registry
        control: { name: 'unknownControl' },
      })
      assertType<ReturnType<typeof field.string>>(result)
    })

    it('errors when no control in registry matches the field type', () => {
      const narrowField = createCustomField<{
        boolOnly: { value: boolean }
      }>()

      const result = narrowField(field.string(), {
        label: 'Test',
        // @ts-expect-error - no control compatible with string
        control: { name: 'boolOnly' },
      })
      assertType<ReturnType<typeof field.string>>(result)
    })
  })
})

describe('defineCustomControls', () => {
  it('infers control value types from component props', () => {
    const c = defineCustomControls({
      str: StringControl,
      num: NumberControl,
    })

    assertType<typeof StringControl>(c.str)
    assertType<typeof NumberControl>(c.num)
  })
})

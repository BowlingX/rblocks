import { assertType, describe, it } from 'vitest'
import type { CustomControlProps } from '../ui/form/json-form/theme/custom-control-context'
import { defineCustomControls } from '../ui/form/json-form/theme/custom-control-context'
import { createCustomField } from './custom-field'
import { field } from './fields'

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

const controls = defineCustomControls({
  stringControl: StringControl,
  numberControl: NumberControl,
  stringArrayControl: StringArrayControl,
  nullableStringControl: NullableStringControl,
})

const customField = createCustomField<typeof controls>()

describe('createCustomField', () => {
  describe('string fields', () => {
    it('accepts a control with matching value type', () => {
      customField(field.string(), {
        label: 'Test',
        control: { name: 'stringControl' },
      })
    })

    it('rejects a control with incompatible value type', () => {
      customField(field.string(), {
        label: 'Test',
        // @ts-expect-error - number control is not compatible with string field
        control: { name: 'numberControl' },
      })
    })

    it('accepts a nullable control when field is nullable', () => {
      customField(field.string().nullable(), {
        label: 'Test',
        control: { name: 'nullableStringControl' },
      })
    })

    it('rejects a nullable control when field is not nullable', () => {
      customField(field.string(), {
        label: 'Test',
        // @ts-expect-error - string | null control is not compatible with string field
        control: { name: 'nullableStringControl' },
      })
    })
  })

  describe('number fields', () => {
    it('accepts a control with matching value type', () => {
      customField(field.number(), {
        label: 'Test',
        control: { name: 'numberControl' },
      })
    })

    it('rejects a control with incompatible value type', () => {
      customField(field.number(), {
        label: 'Test',
        // @ts-expect-error - string control is not compatible with number field
        control: { name: 'stringControl' },
      })
    })
  })

  describe('array fields', () => {
    it('accepts a control with matching value type', () => {
      customField(field.array(field.string()), {
        label: 'Test',
        control: { name: 'stringArrayControl' },
      })
    })

    it('rejects a control with incompatible element type', () => {
      customField(field.array(field.string()), {
        label: 'Test',
        // @ts-expect-error - string control is not compatible with string[] field
        control: { name: 'stringControl' },
      })
    })

    it('rejects a control with incompatible value type', () => {
      customField(field.array(field.number()), {
        label: 'Test',
        // @ts-expect-error - string[] control is not compatible with number[] field
        control: { name: 'stringArrayControl' },
      })
    })
  })

  describe('control name autocomplete', () => {
    it('rejects unknown control names', () => {
      customField(field.string(), {
        label: 'Test',
        // @ts-expect-error - 'unknownControl' does not exist in registry
        control: { name: 'unknownControl' },
      })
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

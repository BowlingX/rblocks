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

const customField = createCustomField(controls)

describe('createCustomField', () => {
  describe('string fields', () => {
    it('accepts a control with matching value type', () => {
      customField.string({
        label: 'Test',
        control: { name: 'stringControl' },
      })
    })

    it('rejects a control with incompatible value type', () => {
      customField.string({
        label: 'Test',
        // @ts-expect-error - number control is not compatible with string field
        control: { name: 'numberControl' },
      })
    })

    it('rejects a control with nullable value type', () => {
      customField.string({
        label: 'Test',
        // @ts-expect-error - string | null is not compatible with string field
        control: { name: 'nullableStringControl' },
      })
    })
  })

  describe('number fields', () => {
    it('accepts a control with matching value type', () => {
      customField.number({
        label: 'Test',
        control: { name: 'numberControl' },
      })
    })

    it('rejects a control with incompatible value type', () => {
      customField.number({
        label: 'Test',
        // @ts-expect-error - string control is not compatible with number field
        control: { name: 'stringControl' },
      })
    })
  })

  describe('array fields', () => {
    it('accepts a control with matching value type', () => {
      customField.array(field.string(), {
        label: 'Test',
        control: { name: 'stringArrayControl' },
      })
    })

    it('rejects a control with incompatible element type', () => {
      customField.array(field.string(), {
        label: 'Test',
        // @ts-expect-error - string control is not compatible with string[] field
        control: { name: 'stringControl' },
      })
    })

    it('rejects a control with incompatible value type', () => {
      customField.array(field.number(), {
        label: 'Test',
        // @ts-expect-error - string[] control is not compatible with number[] field
        control: { name: 'stringArrayControl' },
      })
    })
  })

  describe('control name autocomplete', () => {
    it('rejects unknown control names', () => {
      customField.string({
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

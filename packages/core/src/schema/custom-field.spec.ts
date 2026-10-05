import { assertType, describe, expect, it } from 'vitest'
import * as z from 'zod'

import type { CustomControlProps } from '#ui/form/json-form/theme/custom-control-context.jsx'

import { defineCustomControls } from '#ui/form/json-form/theme/define-custom-controls.js'

import { createCustomField } from './custom-field.js'
import { field } from './fields/index.js'
import { defineLookup } from './lookups.js'
import { getFieldMeta } from './schema-utils.js'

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

interface Product {
  sku: string
}

function ProductControl(_props: CustomControlProps<Product>) {
  return null
}

function ProductListControl(_props: CustomControlProps<Product[]>) {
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
  productControl: ProductControl,
  productListControl: ProductListControl,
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

  it('leaves a reused field untouched when one use is wrapped', () => {
    const price = field.number()
    const wrapped = customField(price, { control: { name: 'numberControl' } })
    expect(getFieldMeta(wrapped)).toMatchObject({
      control: { name: 'numberControl' },
    })
    expect(getFieldMeta(price)).toBeUndefined()
  })
})

describe('customField.lookup', () => {
  const products = defineLookup({
    name: 'products',
    value: z.object({ sku: z.string() }),
  })
  const hotels = defineLookup({ name: 'hotels', value: z.string() })

  it('binds an object lookup to a control with the same value type', () => {
    const single = customField.lookup(products, {
      control: { name: 'productControl' },
    })
    const many = customField.lookup(products, {
      multiple: true,
      control: { name: 'productListControl' },
    })
    expect(getFieldMeta(single)).toMatchObject({
      widget: 'lookup',
      lookup: { name: 'products', mode: 'search' },
      control: { name: 'productControl' },
    })
    expect(getFieldMeta(many)).toMatchObject({ multiple: true })
  })

  it('rejects controls with another value type', () => {
    assertType<z.ZodType>(
      customField.lookup(products, {
        // @ts-expect-error - stringControl stores a string, not a product
        control: { name: 'stringControl' },
      }),
    )
    assertType<z.ZodType>(
      customField.lookup(products, {
        multiple: true,
        // @ts-expect-error - a multiple lookup needs a list control
        control: { name: 'productControl' },
      }),
    )
  })

  it('keeps lookup meta when a lookup field is wrapped', () => {
    const plain = customField(field.lookup(hotels), {
      control: { name: 'stringControl' },
    })
    const labelled = customField(field.lookup(hotels, { label: 'Hotel' }), {
      control: { name: 'stringControl' },
    })
    for (const schema of [plain, labelled]) {
      expect(getFieldMeta(schema)).toMatchObject({
        widget: 'lookup',
        lookup: { name: 'hotels', mode: 'search' },
        control: { name: 'stringControl' },
      })
    }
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

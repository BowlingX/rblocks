import { useCallback, useEffect, useMemo, useState } from 'react'

import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { IntlProvider } from 'react-intl'
import { afterEach, beforeEach, expect, test } from 'vitest'
import * as Y from 'yjs'

import { getFormSnapshot } from '#cms'
import { defineComponent, field } from '#schema'
import { JsonForm, YjsFormProvider } from '#ui/form/json-form'
import {
  type ConvertedSchema,
  componentSchemaToFormSchemaProps,
} from '#ui/form/json-form/json-schema'
import { ThemeProvider } from '#ui/theme'
import {
  type RichText,
  type YMapProxy,
  createYMapProxy,
  isRichText,
} from '#yjs'

import { useYjsFormBinding } from '../yjs-form-binding.js'

afterEach(() => {
  cleanup()
})

const testimonialComponent = defineComponent({
  type: 'testimonial',
  props: field.object({
    testimonials: field.array(
      field.object({
        name: field.string({ label: 'Name' }),
        quote: field.richtext({ label: 'Quote' }),
      }),
    ),
  }),
})

interface TestimonialItem {
  name: string
  quote: RichText | Record<string, unknown>
}

type Props = { testimonials: TestimonialItem[] }

const pm = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
})

let doc: Y.Doc
let ymap: Y.Map<unknown>
let proxy: YMapProxy<Props>
let formProps: ConvertedSchema

beforeEach(() => {
  doc = new Y.Doc()
  ymap = doc.getMap('props')
  proxy = createYMapProxy<Props>(ymap, { doc })
  proxy.testimonials = [
    { name: 'A', quote: pm('AAA') },
    { name: 'B', quote: pm('BBB') },
    { name: 'C', quote: pm('CCC') },
  ]
  formProps = componentSchemaToFormSchemaProps(testimonialComponent)
})

function itemIds() {
  return proxy.testimonials.map(
    (item) => (item as { __id?: string }).__id as string,
  )
}

function itemFragments() {
  return proxy.testimonials.map((item) => {
    if (!isRichText(item.quote)) throw new Error('quote is not RichText')
    return item.quote.fragment
  })
}

function Harness() {
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const handler = () => setVersion((v) => v + 1)
    ymap.observeDeep(handler)
    return () => ymap.unobserveDeep(handler)
  }, [])
  const getProxy = useCallback(
    () => proxy as unknown as Record<string, unknown>,
    [],
  )
  const { pendingFormData, registerFieldPath, handleChange } =
    useYjsFormBinding(getProxy)
  const currentJson = useMemo(() => {
    void version
    return getFormSnapshot(proxy)
  }, [version])

  return (
    <IntlProvider locale="en" defaultLocale="en">
      <ThemeProvider>
        <YjsFormProvider
          proxy={proxy}
          deferStructural={pendingFormData !== null}
          registerFieldPath={registerFieldPath}
        >
          <JsonForm
            formData={pendingFormData ?? currentJson}
            schema={formProps.jsonSchema}
            uiSchema={formProps.uiSchema}
            validator={formProps.validator}
            onChange={handleChange}
          />
        </YjsFormProvider>
      </ThemeProvider>
    </IntlProvider>
  )
}

async function clickCopy(index: number) {
  const buttons = await screen.findAllByRole('button', { name: /copy/iu })
  await userEvent.click(buttons[index]!)
}

test('copying twice mints exactly one key per copy and never churns survivors', async () => {
  const initialIds = itemIds()
  const initialFragments = itemFragments()
  render(<Harness />)

  await clickCopy(0)
  await waitFor(() => expect(proxy.testimonials).toHaveLength(4))

  const afterFirst = itemIds()
  expect(afterFirst[0]).toBe(initialIds[0])
  expect(afterFirst[2]).toBe(initialIds[1])
  expect(afterFirst[3]).toBe(initialIds[2])
  expect(initialIds).not.toContain(afterFirst[1])

  const fragmentsAfterFirst = itemFragments()
  expect(fragmentsAfterFirst[0]).toBe(initialFragments[0])
  expect(fragmentsAfterFirst[2]).toBe(initialFragments[1])
  expect(fragmentsAfterFirst[3]).toBe(initialFragments[2])
  expect(initialFragments).not.toContain(fragmentsAfterFirst[1])

  await clickCopy(0)
  await waitFor(() => expect(proxy.testimonials).toHaveLength(5))

  const afterSecond = itemIds()
  expect(afterSecond[0]).toBe(afterFirst[0])
  expect(afterSecond[2]).toBe(afterFirst[1])
  expect(afterSecond[3]).toBe(afterFirst[2])
  expect(afterSecond[4]).toBe(afterFirst[3])
  expect(afterFirst).not.toContain(afterSecond[1])

  const fragmentsAfterSecond = itemFragments()
  expect(fragmentsAfterSecond[0]).toBe(fragmentsAfterFirst[0])
  expect(fragmentsAfterSecond[2]).toBe(fragmentsAfterFirst[1])
  expect(fragmentsAfterSecond[3]).toBe(fragmentsAfterFirst[2])
  expect(fragmentsAfterSecond[4]).toBe(fragmentsAfterFirst[3])
})

test('remove deletes exactly one item and keeps the survivors intact', async () => {
  const initialIds = itemIds()
  const initialFragments = itemFragments()
  render(<Harness />)

  const buttons = await screen.findAllByRole('button', { name: /remove/iu })
  await userEvent.click(buttons[1]!)
  await waitFor(() => expect(proxy.testimonials).toHaveLength(2))

  expect(itemIds()).toEqual([initialIds[0], initialIds[2]])
  const fragments = itemFragments()
  expect(fragments[0]).toBe(initialFragments[0])
  expect(fragments[1]).toBe(initialFragments[2])
})

test('add defers the invalid new item and leaves Yjs untouched until it is valid', async () => {
  const initialIds = itemIds()
  render(<Harness />)

  const addButton = await screen.findByRole('button', { name: /add/iu })
  await userEvent.click(addButton)

  await screen.findByRole('button', { name: /errors/iu })
  expect(proxy.testimonials).toHaveLength(3)
  expect(itemIds()).toEqual(initialIds)
})

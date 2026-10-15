import { useCallback, useEffect, useMemo, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import {
  act,
  cleanup,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { IntlProvider } from 'react-intl'
import { afterEach, expect, it } from 'vitest'
import * as Y from 'yjs'

import { getFormSnapshot } from '#cms'
import { defineComponent, field } from '#schema'
import { JsonForm, YjsFormProvider } from '#ui/form/json-form'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'
import { ThemeProvider } from '#ui/theme'
import { createYMapProxy } from '#yjs'

import { useYjsFormBinding } from './yjs-form-binding.js'

afterEach(() => {
  cleanup()
})

type Props = Record<string, unknown>

function proxyOf(initial: Props) {
  const doc = new Y.Doc()
  const ymap = doc.getMap('props')
  const proxy = createYMapProxy<Props>(ymap, { doc })
  Object.assign(proxy, initial)
  return { ymap, proxy }
}

const change = (formData: Props, errors: unknown[] = []) =>
  ({ formData, errors }) as unknown as IChangeEvent

it('keeps edits made elsewhere while the form was invalid', () => {
  const { proxy } = proxyOf({
    title: 'Title',
    subtitle: 'Subtitle',
    items: [{ name: 'first' }],
  })
  const { result } = renderHook(() => useYjsFormBinding(() => proxy))
  const rendered = structuredClone(getFormSnapshot(proxy)!)

  act(() => {
    result.current.handleChange(
      change({ ...rendered, title: '' }, [{}]),
      'root_title',
    )
  })
  proxy['subtitle'] = 'Remote subtitle'
  proxy['items'] = [
    ...(getFormSnapshot(proxy)!['items'] as Props[]),
    { name: 'remote' },
  ]
  act(() => {
    result.current.handleChange(
      change({ ...rendered, title: 'Fixed' }),
      'root_title',
    )
  })

  expect(getFormSnapshot(proxy)).toMatchObject({
    title: 'Fixed',
    subtitle: 'Remote subtitle',
    items: [{ name: 'first' }, { name: 'remote' }],
  })
})

const snakeComponent = defineComponent({
  type: 'snake',
  props: field.object({
    hero_title: field.string({ label: 'Hero title' }).optional(),
    seo: field
      .object({ meta_title: field.string({ label: 'Meta title' }).optional() })
      .optional(),
  }),
})

function SnakeForm({ ymap, proxy }: ReturnType<typeof proxyOf>) {
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const handler = () => setVersion((v) => v + 1)
    ymap.observeDeep(handler)
    return () => ymap.unobserveDeep(handler)
  }, [ymap])
  const getProxy = useCallback(() => proxy, [proxy])
  const { pendingFormData, registerFieldPath, handleChange } =
    useYjsFormBinding(getProxy)
  const formProps = useMemo(
    () => componentSchemaToFormSchemaProps(snakeComponent),
    [],
  )
  const formData = useMemo(() => {
    void version
    return getFormSnapshot(proxy)
  }, [proxy, version])

  return (
    <IntlProvider locale="en" defaultLocale="en">
      <ThemeProvider>
        <YjsFormProvider
          proxy={proxy}
          deferStructural={pendingFormData !== null}
          registerFieldPath={registerFieldPath}
        >
          <JsonForm
            formData={pendingFormData ?? formData}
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

it('writes fields whose keys contain underscores to their own path', async () => {
  const doc = proxyOf({ seo: {} })
  render(<SnakeForm {...doc} />)

  await userEvent.type(await screen.findByLabelText('Hero title'), 'Hi')
  await userEvent.type(await screen.findByLabelText('Meta title'), 'Meta')

  await waitFor(() =>
    expect(getFormSnapshot(doc.proxy)).toEqual({
      hero_title: 'Hi',
      seo: { meta_title: 'Meta' },
    }),
  )
})

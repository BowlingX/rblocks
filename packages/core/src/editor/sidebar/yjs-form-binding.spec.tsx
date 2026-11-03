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
import { afterEach, expect, it } from 'vitest'
import * as Y from 'yjs'

import { getFormSnapshot } from '#cms'
import { defineComponent, field } from '#schema'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'
import { createYMapProxy } from '#yjs'

import { YjsFormHarness } from './__tests__/yjs-form-harness.js'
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

it('writes nothing for a change of a field it does not know the path of', () => {
  const { proxy } = proxyOf({ title: 'Title', subtitle: 'Subtitle' })
  const { result } = renderHook(() => useYjsFormBinding(() => proxy))

  act(() => {
    result.current.handleChange(change({ title: 'Stale' }), 'root_unknown')
  })

  expect(getFormSnapshot(proxy)).toEqual({
    title: 'Title',
    subtitle: 'Subtitle',
  })
})

const snakeFormProps = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'snake',
    props: field.object({
      hero_title: field.string({ label: 'Hero title' }).optional(),
      seo: field
        .object({
          meta_title: field.string({ label: 'Meta title' }).optional(),
        })
        .optional(),
    }),
  }),
)

it('writes fields whose keys contain underscores to their own path', async () => {
  const doc = proxyOf({ seo: {} })
  render(<YjsFormHarness {...doc} formProps={snakeFormProps} />)

  await userEvent.type(await screen.findByLabelText('Hero title'), 'Hi')
  await userEvent.type(await screen.findByLabelText('Meta title'), 'Meta')

  await waitFor(() =>
    expect(getFormSnapshot(doc.proxy)).toEqual({
      hero_title: 'Hi',
      seo: { meta_title: 'Meta' },
    }),
  )
})

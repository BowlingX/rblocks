import type { PropsWithChildren } from 'react'

import { renderHook } from '@testing-library/react'
import { expect, it } from 'vitest'
import * as Y from 'yjs'

import { createYMapProxy, isRichText } from '#yjs'

import { useYjsFormContext } from './yjs-form-context.js'
import { YjsFormProvider } from './yjs-form-provider.js'

const body = {
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hi' }] }],
}

it('resolves rich text through record keys that contain dots', () => {
  const doc = new Y.Doc()
  const ymap = doc.getMap('props')
  const proxy = createYMapProxy<Record<string, unknown>>(ymap, { doc })
  proxy['rec'] = { 'a.b': { body } }
  const wrapper = ({ children }: PropsWithChildren) => (
    <YjsFormProvider proxy={proxy}>{children}</YjsFormProvider>
  )

  const { result } = renderHook(() => useYjsFormContext(), { wrapper })

  const richText = result.current!.getRichText(['rec', 'a.b', 'body'])
  expect(richText !== null && isRichText(richText)).toBe(true)
  const record = (ymap.get('rec') as Y.Map<unknown>).get(
    'a.b',
  ) as Y.Map<unknown>
  expect(richText!.fragment).toBe(record.get('body'))
  expect(result.current!.getRichText(['rec', 'missing', 'body'])).toBeNull()
  expect(result.current!.getRichText([])).toBeNull()
})

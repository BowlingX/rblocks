import { describe, expect, it } from 'vitest'

import { messages } from '../app.lang.js'
import { snapshotStateOf } from './snapshot-state.js'

describe('snapshotStateOf', () => {
  it('reads a delivered document', () => {
    const root = [{ id: 'n', type: 'hero', props: {}, children: [] }]
    expect(
      snapshotStateOf({
        content: [{ type: 'text', text: 'ok' }],
        structuredContent: { document: { root } },
      }),
    ).toEqual({ status: 'ready', document: { root } })
  })

  it('surfaces the tool error text', () => {
    expect(
      snapshotStateOf({
        isError: true,
        content: [{ type: 'text', text: 'Nothing is published' }],
      }),
    ).toEqual({ status: 'error', message: 'Nothing is published' })
  })

  it('rejects malformed data', () => {
    expect(
      snapshotStateOf({ content: [], structuredContent: { document: {} } }),
    ).toEqual({ status: 'error', message: messages.unexpectedData })
  })
})

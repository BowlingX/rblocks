import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { getFormSnapshot } from '#cms'
import { createYMapProxy } from '#yjs'

import { createFormSession } from './form-session.js'

function nodeProps(initial: Record<string, unknown>) {
  const doc = new Y.Doc()
  const props = createYMapProxy<Record<string, unknown>>(doc.getMap('props'), {
    doc,
  })
  Object.assign(props, initial)
  return props
}

describe('createFormSession', () => {
  it('holds an invalid value back until a valid one merges the form', () => {
    const props = nodeProps({ title: 'Title', subtitle: 'Sub' })
    const session = createFormSession()

    expect(
      session.change(props, {
        formData: { title: '', subtitle: 'Sub' },
        valid: false,
        path: ['title'],
      }),
    ).toBe(true)
    expect(session.formData()).toEqual({ title: '', subtitle: 'Sub' })
    expect(getFormSnapshot(props)).toEqual({ title: 'Title', subtitle: 'Sub' })

    props['subtitle'] = 'Elsewhere'
    expect(
      session.change(props, {
        formData: { title: 'New', subtitle: 'Sub' },
        valid: true,
        path: ['title'],
      }),
    ).toBe(false)
    expect(session.formData()).toBeNull()
    expect(getFormSnapshot(props)).toEqual({
      title: 'New',
      subtitle: 'Elsewhere',
    })
  })

  it('drops the held value on clear', () => {
    const props = nodeProps({ title: 'Title' })
    const session = createFormSession()
    session.change(props, {
      formData: { title: '' },
      valid: false,
      path: ['title'],
    })

    session.clear()

    expect(session.formData()).toBeNull()
    expect(
      session.change(props, {
        formData: { title: 'Next' },
        valid: true,
        path: ['title'],
      }),
    ).toBe(false)
    expect(getFormSnapshot(props)).toEqual({ title: 'Next' })
  })
})

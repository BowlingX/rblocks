import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { getFormSnapshot } from '#cms'
import { createYMapProxy } from '#yjs'

import { type FormChange, applyFormChange } from './form-write.js'

type Props = Record<string, unknown>

function nodeProps(initial: Props) {
  const doc = new Y.Doc()
  const props = createYMapProxy<Props>(doc.getMap('props'), { doc })
  Object.assign(props, initial)
  return props
}

function changeOf(formData: Props, overrides: Partial<FormChange> = {}) {
  return { formData, valid: true, path: undefined, pending: null, ...overrides }
}

describe('applyFormChange', () => {
  it('writes only the changed field of a valid change', () => {
    const props = nodeProps({ title: 'Title', subtitle: 'Subtitle' })

    const pending = applyFormChange(
      props,
      changeOf({ title: 'New', subtitle: 'Stale' }, { path: ['title'] }),
    )

    expect(pending).toBeNull()
    expect(getFormSnapshot(props)).toEqual({
      title: 'New',
      subtitle: 'Subtitle',
    })
  })

  it('writes every top-level key that differs for a change of all fields', () => {
    const props = nodeProps({ title: 'Title', subtitle: 'Subtitle', note: 'x' })

    const pending = applyFormChange(
      props,
      changeOf({ title: 'New', subtitle: 'Subtitle' }, { path: 'all' }),
    )

    expect(pending).toBeNull()
    expect(getFormSnapshot(props)).toEqual({
      title: 'New',
      subtitle: 'Subtitle',
    })
  })

  it('writes nothing for a valid change that names no field', () => {
    const props = nodeProps({ title: 'Title', subtitle: 'Subtitle', note: 'x' })

    const pending = applyFormChange(
      props,
      changeOf({ title: 'Stale', subtitle: 'Subtitle' }),
    )

    expect(pending).toBeNull()
    expect(getFormSnapshot(props)).toEqual({
      title: 'Title',
      subtitle: 'Subtitle',
      note: 'x',
    })
  })

  it('holds an invalid change back against the document as it stood', () => {
    const props = nodeProps({ title: 'Title' })

    const pending = applyFormChange(
      props,
      changeOf({ title: '' }, { valid: false, path: ['title'] }),
    )

    expect(pending).toEqual({
      formData: { title: '' },
      baseline: { title: 'Title' },
    })
    expect(getFormSnapshot(props)).toEqual({ title: 'Title' })
  })

  it('keeps the first baseline while the form stays invalid', () => {
    const props = nodeProps({ title: 'Title' })
    const first = applyFormChange(
      props,
      changeOf({ title: '' }, { valid: false }),
    )
    props['title'] = 'Remote'

    const second = applyFormChange(
      props,
      changeOf({ title: ' ' }, { valid: false, pending: first }),
    )

    expect(second?.baseline).toEqual({ title: 'Title' })
  })

  it('merges the held form over edits made elsewhere once it is valid', () => {
    const props = nodeProps({ title: 'Title', subtitle: 'Subtitle', note: 'x' })
    const pending = applyFormChange(
      props,
      changeOf(
        { title: '', subtitle: 'Subtitle', note: 'x' },
        { valid: false },
      ),
    )
    props['subtitle'] = 'Remote subtitle'

    const next = applyFormChange(
      props,
      changeOf({ title: 'Fixed', subtitle: 'Subtitle' }, { pending }),
    )

    expect(next).toBeNull()
    expect(getFormSnapshot(props)).toEqual({
      title: 'Fixed',
      subtitle: 'Remote subtitle',
    })
  })

  it('keeps what is pending while there are no node props to write', () => {
    const held = applyFormChange(
      null,
      changeOf({ title: '' }, { valid: false }),
    )
    expect(held).toEqual({ formData: { title: '' }, baseline: {} })

    expect(
      applyFormChange(null, changeOf({ title: 'Ok' }, { pending: held })),
    ).toBe(held)
  })
})

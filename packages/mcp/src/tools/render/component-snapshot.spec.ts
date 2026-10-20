import type { StaticDocument } from '@rblocks/core/cms/static'

import { describe, expect, it } from 'vitest'

import { editContext } from '#tools/__fixtures__/edit-context.js'

import { buildComponentSnapshot } from './component-snapshot.js'

function slidesOf(document: StaticDocument) {
  const slot = document.root[0]!.children.find(
    (child) => child.slotName === 'slides',
  )
  return slot?.children ?? []
}

describe('buildComponentSnapshot', () => {
  it('seeds defaults and applies overrides', async () => {
    const document = await buildComponentSnapshot(editContext().ctx, {
      kind: 'component',
      type: 'hero',
      props: { title: 'Override' },
    })
    expect(document.root).toHaveLength(1)
    expect(document.root[0]).toMatchObject({
      type: 'hero',
      props: { title: 'Override' },
    })
  })

  it('ignores a prop path through constructor.prototype', async () => {
    await buildComponentSnapshot(editContext().ctx, {
      kind: 'component',
      type: 'hero',
      props: { 'constructor.prototype.polluted': 'yes' },
    }).catch(() => null)
    expect(Object.prototype).not.toHaveProperty('polluted')
  })

  it('materialises default slots unless told otherwise', async () => {
    const seeded = await buildComponentSnapshot(editContext().ctx, {
      kind: 'component',
      type: 'slider',
      props: {},
    })
    expect(slidesOf(seeded)).toHaveLength(2)

    const empty = await buildComponentSnapshot(editContext().ctx, {
      kind: 'component',
      type: 'slider',
      props: {},
      seedDefaultSlots: false,
    })
    expect(slidesOf(empty)).toHaveLength(0)
  })

  it('refuses an unknown type without naming edit ops', async () => {
    await expect(
      buildComponentSnapshot(editContext().ctx, {
        kind: 'component',
        type: 'missing',
        props: {},
      }),
    ).rejects.toThrow(/^Nothing to preview\. 1 problem\(s\):\n {2}(?!ops\[)/u)
  })

  it('refuses props the schema rejects', async () => {
    await expect(
      buildComponentSnapshot(editContext().ctx, {
        kind: 'component',
        type: 'hero',
        props: { title: 42 },
      }),
    ).rejects.toThrow(/^Nothing to preview\. 1 problem\(s\):\n {2}"title"/u)
  })
})

import { assertType, describe, expect, it } from 'vitest'
import * as z from 'zod'

import { createCustomField } from '#schema'

import type { BuiltinControls } from '../controls/index.js'
import type { LinkFieldValue } from './types.js'

import { documentHref, isLinkValue } from './helpers.js'
import { link } from './link.js'

const customField = createCustomField<BuiltinControls>()

const widgets: LinkFieldValue = {
  $link: true,
  id: '7d4a2c1e-0000-4000-8000-000000000001',
  slugPath: 'products/widgets',
}

describe('link', () => {
  it('infers a nullable single value', () => {
    const single = link({ label: 'Link' })
    assertType<LinkFieldValue | null>(null as z.infer<typeof single>)
  })

  it('infers an array value with multiple', () => {
    const multi = link({ multiple: true, label: 'Links' })
    assertType<LinkFieldValue[]>([] as z.infer<typeof multi>)
  })

  it('shares one definition across single and multiple link fields', () => {
    const props = z.object({
      primary: link(),
      secondary: link(),
      related: link({ multiple: true }),
    })
    const json = z.toJSONSchema(props, { io: 'input' })

    expect(Object.keys(json.$defs ?? {})).toEqual(['LinkReference'])
    expect(
      props.safeParse({ primary: widgets, related: [widgets] }).success,
    ).toBe(true)
    expect(
      props.safeParse({ primary: { $link: true, id: 'nope' } }).success,
    ).toBe(false)
  })

  it('binds single values to the blocks:link control only', () => {
    const bound = customField(link(), {
      label: 'Link',
      control: { name: 'blocks:link' },
    })
    assertType<LinkFieldValue | null>(null as z.infer<typeof bound>)
    customField(link(), {
      label: 'Link',
      // @ts-expect-error - the list control is incompatible with a single link value
      control: { name: 'blocks:linkList' },
    })
  })

  it('binds multi values to the blocks:linkList control only', () => {
    const bound = customField(link({ multiple: true }), {
      label: 'Links',
      control: { name: 'blocks:linkList' },
    })
    assertType<LinkFieldValue[]>([] as z.infer<typeof bound>)
    customField(link({ multiple: true }), {
      label: 'Links',
      // @ts-expect-error - the single control is incompatible with a link list value
      control: { name: 'blocks:link' },
    })
  })

  it('defaults a missing single value to null', () => {
    expect(z.object({ page: link() }).parse({})).toEqual({ page: null })
  })

  it('defaults a missing multi value to an empty array', () => {
    expect(z.object({ pages: link({ multiple: true }) }).parse({})).toEqual({
      pages: [],
    })
  })

  it('accepts a marked link value and rejects an unmarked one', () => {
    expect(link().parse(widgets)).toEqual(widgets)
    expect(
      link().safeParse({ id: widgets.id, slugPath: widgets.slugPath }).success,
    ).toBe(false)
  })

  it('rejects a non-uuid id', () => {
    expect(link().safeParse({ ...widgets, id: 'not-a-uuid' }).success).toBe(
      false,
    )
  })
})

describe('isLinkValue', () => {
  it('accepts marked values and rejects everything else', () => {
    expect(isLinkValue(widgets)).toBe(true)
    expect(isLinkValue(null)).toBe(false)
    expect(isLinkValue({ id: widgets.id, slugPath: widgets.slugPath })).toBe(
      false,
    )
    expect(isLinkValue({ $link: true })).toBe(false)
    expect(isLinkValue('products/widgets')).toBe(false)
  })
})

describe('documentHref', () => {
  const linkTo = (slugPath: string) => ({
    $link: true as const,
    id: '00000000-0000-4000-8000-000000000000',
    slugPath,
  })

  it('links only slug paths a page can have', () => {
    expect(documentHref(linkTo('blog/post-1'))).toBe('/blog/post-1')
    expect(documentHref(linkTo(''))).toBe('/')
    expect(documentHref(linkTo('/evil.com'))).toBeNull()
    expect(documentHref(linkTo('\\evil.com'))).toBeNull()
    expect(link().safeParse(linkTo('/evil.com')).success).toBe(false)
  })
})

import type { RJSFSchema, UiSchema } from '@rjsf/utils'

import { createIntl } from 'react-intl'
import { describe, expect, it } from 'vitest'

import { ASSET_CONTROL_NAME, LINK_CONTROL_NAME } from '#fields'
import { linkKindsFor } from '#tiptap/schema'

import { buildLinkFormSchemaProps } from './link-form-schema.js'

const intl = createIntl({ locale: 'en' })

const build = (assets?: { accept?: ('image' | 'video' | 'other')[] } | null) =>
  buildLinkFormSchemaProps(intl, assets)

const destinationOf = (jsonSchema: RJSFSchema) =>
  (jsonSchema.properties as Record<string, RJSFSchema>)['destination']!

const branches = (jsonSchema: RJSFSchema) =>
  (
    destinationOf(jsonSchema).dependencies as Record<
      string,
      { oneOf: RJSFSchema[] }
    >
  )['kind']!.oneOf

const kindEnum = (jsonSchema: RJSFSchema) =>
  (destinationOf(jsonSchema).properties as Record<string, RJSFSchema>)['kind']!
    .enum

const controlName = (ui: UiSchema | undefined) =>
  (ui?.['ui:options'] as { controlName?: string } | undefined)?.controlName

describe('link form schema', () => {
  it('renders the destination switch as a radio', () => {
    const { uiSchema } = build()
    expect(uiSchema['destination']?.['kind']).toMatchObject({
      'ui:widget': 'RadioWidget',
    })
  })

  it('collapses the options group by default', () => {
    const { uiSchema } = build()
    expect(uiSchema['options']?.['ui:options']).toMatchObject({
      collapsed: true,
    })
    expect(uiSchema['destination']?.['ui:options']).not.toMatchObject({
      collapsed: true,
    })
  })

  it('binds each branch to its own picker control', () => {
    const { uiSchema } = build({})
    const destination = uiSchema['destination'] as UiSchema
    expect(controlName(destination['documentRef'] as UiSchema)).toBe(
      LINK_CONTROL_NAME,
    )
    expect(controlName(destination['assetRef'] as UiSchema)).toBe(
      ASSET_CONTROL_NAME,
    )
  })

  it('keeps the asset picker free of the crop affordance', () => {
    const { uiSchema } = build({})
    const assetUi = (uiSchema['destination'] as UiSchema)[
      'assetRef'
    ] as UiSchema
    expect(
      (assetUi['ui:options'] as { controlOptions?: { imageEdit?: boolean } })
        .controlOptions?.imageEdit,
    ).toBe(false)
  })

  // The form builds branches from literal tuples while consumers read the kind
  // list, so only this pins the two together.
  it.each([
    ['no assets', undefined, false],
    ['assets', { accept: ['image' as const] }, true],
  ])('offers exactly the kinds %s enables', (_label, assets, enabled) => {
    const { jsonSchema } = build(assets)
    expect(kindEnum(jsonSchema)).toEqual([...linkKindsFor(enabled)])
    expect(branches(jsonSchema)).toHaveLength(linkKindsFor(enabled).length)
  })
})

describe('link form validation', () => {
  const parse = (values: unknown, assets?: Record<string, never> | null) =>
    build(assets).validator.validateFormData(values as never, {} as never)

  const options = { target: '_self' as const }

  it('accepts each destination', () => {
    expect(
      parse({
        destination: {
          kind: 'external',
          url: 'https://example.com',
        },
        options,
      }).errors,
    ).toEqual([])
  })

  it('refuses an unsafe external url', () => {
    expect(
      parse({
        destination: { kind: 'external', url: 'javascript:alert(1)' },
        options,
      }).errors.length,
    ).toBeGreaterThan(0)
  })

  it('refuses a query or anchor that carries its own marker', () => {
    expect(
      parse({
        destination: { kind: 'external', url: '/a' },
        options: { ...options, query: '?x=1' },
      }).errors.length,
    ).toBeGreaterThan(0)
    expect(
      parse({
        destination: { kind: 'external', url: '/a' },
        options: { ...options, anchor: '#top' },
      }).errors.length,
    ).toBeGreaterThan(0)
  })
})

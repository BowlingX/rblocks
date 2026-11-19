// fallow-ignore-file code-duplication
// test intentionally mirrors docs example schemas

import type { RJSFValidationError } from '@rjsf/utils'

import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { defineComponent, field } from '#schema'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'

import { dedupeErrors } from './dedupe-errors.js'
import { type BreadcrumbLabels, buildBreadcrumbs } from './error-path.js'

const labels: BreadcrumbLabels = {
  root: 'Form',
  unionOption: (position) => `Option ${position}`,
}

describe('buildBreadcrumbs', () => {
  it('resolves $ref-wrapped item titles inside arrays of objects', () => {
    const schema = defineComponent({
      type: 't',
      props: field.object({
        links: field.array(
          field.object({
            label: field.string({ label: 'Link Label' }),
            url: field.string({ label: 'Link URL' }),
          }),
          { label: 'Links' },
        ),
      }),
    })

    const { jsonSchema } = componentSchemaToFormSchemaProps(schema)
    const crumbs = buildBreadcrumbs('.links.0.label', jsonSchema, labels)

    expect(crumbs.map((c) => c.label)).toEqual(['Links', '#1', 'Link Label'])
  })

  it('resolves $ref-wrapped leaf titles on refined fields', () => {
    const schema = defineComponent({
      type: 't',
      props: field.object({
        variants: field
          .array(
            field
              .object({
                displayName: field
                  .string({ label: 'Display name' })
                  .min(1, { message: 'required' }),
              })
              .refine(() => true, { message: 'm', path: ['displayName'] }),
            { label: 'Variants' },
          )
          .min(1),
      }),
    })

    const { jsonSchema } = componentSchemaToFormSchemaProps(schema)
    const crumbs = buildBreadcrumbs(
      '.variants.3.displayName',
      jsonSchema,
      labels,
    )

    expect(crumbs.map((c) => c.label)).toEqual([
      'Variants',
      '#4',
      'Display name',
    ])
  })

  it('resolves union branch titles via the active anyOf option', () => {
    const schema = defineComponent({
      type: 't',
      props: field.object({
        link: field.union(
          [
            field.object({ page: field.string({ label: 'Page ID' }) }),
            field.object({
              url: field.string({ label: 'External URL' }),
            }),
          ],
          { label: 'Link', optionLabels: ['Internal page', 'External URL'] },
        ),
      }),
    })

    const { jsonSchema } = componentSchemaToFormSchemaProps(schema)
    const crumbs = buildBreadcrumbs('.link.url', jsonSchema, labels, {
      unionPath: ['link'],
      branchIndex: 1,
      branchLabel: 'External URL',
    })

    expect(crumbs.map((c) => c.label)).toEqual([
      'Link',
      'External URL',
      'External URL',
    ])
  })

  it('resolves discriminated-union branch titles via dependencies.oneOf', () => {
    const schema = defineComponent({
      type: 't',
      props: field.object({
        media: field.discriminatedUnion(
          'type',
          [
            z.object({
              type: z.literal('image'),
              src: field.string({ label: 'Image URL' }),
            }),
            z.object({
              type: z.literal('video'),
              src: field.string({ label: 'Video URL' }),
              poster: field.string({ label: 'Poster' }),
            }),
          ],
          { label: 'Media' },
        ),
      }),
    })

    const { jsonSchema } = componentSchemaToFormSchemaProps(schema)
    const posterCrumbs = buildBreadcrumbs('.media.poster', jsonSchema, labels)
    expect(posterCrumbs.map((c) => c.label)).toEqual(['Media', 'Poster'])
  })
})

describe('dedupeErrors', () => {
  const makeError = (
    property: string,
    message: string,
  ): RJSFValidationError => ({
    property,
    message,
    name: '',
    params: {},
    stack: `${property} ${message}`,
  })

  it('drops errors sharing property and message, whichever rule raised them', () => {
    const required = makeError('.name', 'Please enter a name.')
    const tooShort = { ...required, name: 'minLength' }
    const result = dedupeErrors([required, tooShort])

    expect(result).toEqual([required])
  })

  it('keeps distinct messages on the same property', () => {
    const required = makeError('.slug', 'Please enter a slug.')
    const conflict = makeError(
      '.slug',
      'A document with slug "home" already exists.',
    )
    const result = dedupeErrors([required, conflict])

    expect(result).toHaveLength(2)
  })
})

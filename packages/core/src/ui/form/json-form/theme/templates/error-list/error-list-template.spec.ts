// fallow-ignore-file code-duplication
// test intentionally mirrors docs example schemas

import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import {
  componentSchemaToFormSchemaProps,
  defineComponent,
  field,
} from '#schema'

import { buildBreadcrumbs } from './error-list-template.js'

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
    const crumbs = buildBreadcrumbs('.links.0.label', jsonSchema)

    expect(crumbs.map((c) => c.label)).toEqual(['Links', '#1', 'Link Label'])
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
    const crumbs = buildBreadcrumbs('.link.url', jsonSchema, {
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
    const posterCrumbs = buildBreadcrumbs('.media.poster', jsonSchema)
    expect(posterCrumbs.map((c) => c.label)).toEqual(['Media', 'Poster'])
  })
})

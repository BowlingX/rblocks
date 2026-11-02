// fallow-ignore-file code-duplication
// test intentionally mirrors docs example schemas

import { describe, expect, it } from 'vitest'
import * as z from 'zod'

import { field } from '#schema'

import { createZodRjsfValidator, zodIssuesOf } from './zod-rjsf-validator.js'

describe('createZodRjsfValidator', () => {
  describe('unions', () => {
    it('emits per-branch errors instead of a single generic "Invalid input"', () => {
      const schema = field.object({
        link: field.union(
          [
            field.object({ page: field.string({ label: 'Page' }) }),
            field.object({
              url: field.url({ label: 'URL' }),
              openInNewTab: field.boolean({ label: 'Open in new tab' }),
            }),
          ],
          {
            label: 'Link',
            optionLabels: ['Internal page', 'External URL'],
          },
        ),
      })

      const validator = createZodRjsfValidator(schema)
      const { errors, errorSchema } = validator.validateFormData(
        { link: {} },
        {},
      )

      expect(errors.map((e) => e.message)).not.toContain('Invalid input')

      const properties = errors.map((e) => e.property)
      expect(properties).toContain('.link.page')
      expect(properties).toContain('.link.url')
      expect(properties).not.toContain('.link')

      const linkErrors = (errorSchema as Record<string, unknown>)['link'] as
        | {
            page?: { __errors?: string[] }
            url?: { __errors?: string[] }
          }
        | undefined
      expect(linkErrors?.page?.__errors?.[0]).toMatch(/expected string/iu)
      expect(linkErrors?.url?.__errors?.[0]).toMatch(/expected string/iu)
    })

    it('attaches union branch metadata (index + label) via params.union', () => {
      const schema = field.object({
        link: field.union(
          [
            field.object({ page: field.string({ label: 'Page' }) }),
            field.object({ url: field.url({ label: 'URL' }) }),
          ],
          {
            label: 'Link',
            optionLabels: ['Internal page', 'External URL'],
          },
        ),
      })

      const validator = createZodRjsfValidator(schema)
      const { errors } = validator.validateFormData({ link: {} }, {})

      const pageError = errors.find((e) => e.property === '.link.page')
      const urlError = errors.find((e) => e.property === '.link.url')

      expect(pageError?.params?.union).toEqual({
        unionPath: ['link'],
        branchIndex: 0,
        branchLabel: 'Internal page',
      })
      expect(urlError?.params?.union).toEqual({
        unionPath: ['link'],
        branchIndex: 1,
        branchLabel: 'External URL',
      })
    })

    it('reports field-level errors for discriminated unions', () => {
      const schema = field.object({
        media: field.discriminatedUnion('type', [
          z.object({
            type: z.literal('image'),
            src: field.string({ label: 'Image URL' }),
          }),
          z.object({
            type: z.literal('video'),
            src: field.string({ label: 'Video URL' }),
            poster: field.string({ label: 'Poster' }),
          }),
        ]),
      })

      const validator = createZodRjsfValidator(schema)
      const { errors } = validator.validateFormData(
        { media: { type: 'video' } },
        {},
      )

      const properties = errors.map((e) => e.property)
      expect(properties).toContain('.media.src')
      expect(properties).toContain('.media.poster')
    })
  })

  describe('plain object errors', () => {
    it('passes through field-level errors with paths', () => {
      const schema = field.object({
        name: field.string({ label: 'Name' }).min(3),
      })

      const validator = createZodRjsfValidator(schema)
      const { errors } = validator.validateFormData({ name: 'a' }, {})

      expect(errors).toHaveLength(1)
      expect(errors[0]?.property).toBe('.name')
    })
  })
})

describe('zodIssuesOf', () => {
  const schema = field.object({
    title: field.string({ label: 'Title' }),
    count: field.number({ label: 'Count' }),
  })

  it('is empty for a valid value', () => {
    expect(zodIssuesOf(schema, { title: 'Hi', count: 1 })).toEqual([])
  })

  it('lists every issue with its path', () => {
    const issues = zodIssuesOf(schema, { title: 1 })
    expect(issues.map((issue) => issue.path)).toEqual([['title'], ['count']])
    expect(issues.every((issue) => issue.code === 'invalid_type')).toBe(true)
  })
})

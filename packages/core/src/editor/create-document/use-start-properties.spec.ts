import { expect, test } from 'vitest'

import { defineDocument, field } from '#schema'

import { typeProperties } from './use-start-properties.js'

const landing = defineDocument({
  type: 'landing',
  displayLabel: 'Landing page',
  meta: field.object({
    title: field.string({ label: 'Title' }),
    teaser: field.string({ label: 'Teaser' }).optional(),
  }),
  defaultMeta: () => ({ title: 'Untitled page' }),
})

test('fills in the defaults of a blank type and names every property', () => {
  expect(typeProperties(landing)).toMatchObject({
    typeLabel: 'Landing page',
    fields: ['title', 'teaser'],
    initial: { title: 'Untitled page' },
  })
})

test('takes the values of a template over the defaults of its type', () => {
  expect(typeProperties(landing, { teaser: 'Half off' })?.initial).toEqual({
    teaser: 'Half off',
  })
})

test('has no form for a type without properties or one the site does not know', () => {
  const plain = defineDocument({ type: 'plain', meta: field.object({}) })
  expect(typeProperties(plain)).toBeNull()
  expect(typeProperties(null)).toBeNull()
})

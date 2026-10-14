import { createIntl } from 'react-intl'
import { describe, expect, expectTypeOf, it } from 'vitest'
import * as z from 'zod'

import type { PropsOf } from '#schema/type-utils.js'
import type { CMSFieldMetaWithControl } from '#schema/types.js'

import { deLocaleModule } from '#app/intl/locales/de.js'
import { defineCollection } from '#schema/collection.js'
import { defineComponent } from '#schema/component.js'
import { defineDocument } from '#schema/document.js'
import { isSchemaFieldLabel } from '#schema/field-messages.js'
import { field } from '#schema/fields/index.js'
import { getFieldMeta } from '#schema/schema-utils.js'
import { createFormSchemaProps } from '#ui/form/json-form/json-schema/index.js'
import { localizeUiSchema } from '#ui/form/json-form/json-schema/ui-messages.js'

import { LINK_CONTROL_NAME } from '../link/control-names.js'
import { fieldLabelResolver } from '../list-field/field-labels.js'
import { documentQuery } from './document-query.js'

const pageMeta = z.object({ description: field.string() })
const postMeta = z.object({
  description: field.string(),
  date: field.datetime({ label: 'Date', index: true }),
  kind: field.enum({ options: ['news', 'guide'], label: 'Kind', index: true }),
  summary: field.string(),
})

const shapeOf = (schema: z.ZodType) =>
  ((schema as z.ZodLazy).unwrap() as z.ZodDefault<z.ZodObject>).unwrap().shape

describe('documentQuery', () => {
  it('reports every part that does not fit the listed types at once', () => {
    expect(() =>
      documentQuery(
        { page: pageMeta, post: postMeta },
        {
          fields: ['summary' as never],
          where: { $type: 'page' } as never,
          orderBy: 'date' as never,
          editable: {
            descendants: true,
            types: { post: { where: ['summary' as never] } },
          },
        },
      ),
    ).toThrow(
      /field "summary" is not a meta field of every type[\s\S]*where.\$type[\s\S]*descendants needs editable.parent[\s\S]*type "page": order "date" is not a sortable field[\s\S]*type "post": filter "summary" is not an indexed field/u,
    )
    expect(() =>
      documentQuery(
        { page: pageMeta },
        {
          where: {
            $id: { ne: 'a' },
            $slugPath: { ne: 'b' },
            $parent: null,
            $notWithin: 'c',
            $createdAt: { gte: '2026-01-01' },
            $updatedAt: { gte: '2026-01-01' },
            $publishedAt: { gte: '2026-01-01' },
            $within: 'd',
          },
        },
      ),
    ).toThrow(/at most 8 conditions per object/u)
  })

  it('stores the parent page picked with the link picker for a single type', () => {
    const shape = shapeOf(
      documentQuery(
        { page: pageMeta },
        { editable: { parent: true, descendants: true } },
      ),
    )
    expect(Object.keys(shape)).toEqual(['parent', 'descendants'])
    expect(
      (getFieldMeta(shape['parent']!) as CMSFieldMetaWithControl).control?.name,
    ).toBe(LINK_CONTROL_NAME)
  })

  it('lets editors pick one of several types, each with its own filters and orders', () => {
    const list = documentQuery(
      { page: pageMeta, post: postMeta },
      {
        editable: {
          types: { post: { where: ['kind'], orderBy: ['date', '$name'] } },
        },
      },
    ) as unknown as z.ZodLazy<z.ZodType>
    const stored = list.unwrap()
    expect(stored.parse({ type: 'post', where: { kind: 'news' } })).toEqual({
      type: 'post',
      where: { kind: 'news' },
    })
    expect(stored.parse({ type: 'page', orderBy: 'date' })).toEqual({
      type: 'page',
    })
  })

  it('takes its labels from the German messages and document types', () => {
    const props = z.object({
      pages: documentQuery(
        { page: pageMeta, post: postMeta },
        {
          editable: {
            parent: true,
            types: { post: { where: ['kind'] } },
          },
        },
      ),
    })
    const resolveFieldLabel = fieldLabelResolver({
      collections: {},
      documentTypes: {
        page: defineDocument({
          type: 'page',
          displayLabel: 'Seite',
          meta: pageMeta,
        }),
        post: defineDocument({
          type: 'post',
          displayLabel: 'Beitrag',
          meta: postMeta.extend({
            kind: field.enum({ options: ['news', 'guide'], label: 'Art' }),
          }),
        }),
      },
    })
    const intl = createIntl({ locale: 'de', messages: deLocaleModule.messages })
    const uiSchema = localizeUiSchema(
      createFormSchemaProps(props).uiSchema,
      (source) =>
        isSchemaFieldLabel(source)
          ? resolveFieldLabel(source)
          : intl.formatMessage(source),
    )
    expect(uiSchema['pages']).toMatchObject({
      type: { 'ui:title': 'Seitentyp', 'ui:enumNames': ['Seite', 'Beitrag'] },
      parent: { 'ui:title': 'Übergeordnete Seite' },
      where: { kind: { 'ui:title': 'Art' } },
    })
  })

  it('is refused where lists of documents would read themselves', () => {
    const pages = documentQuery({ page: pageMeta })
    expect(() =>
      defineDocument({ type: 'page', meta: z.object({ pages }) }),
    ).toThrow(/meta fields cannot list documents/u)
    expect(() =>
      defineCollection({
        name: 'posts',
        titleField: 'title',
        fields: z.object({ title: field.string(), pages }),
      }),
    ).toThrow(/cannot list collection items or documents/u)
  })

  it('types the listed pages with the read meta fields', () => {
    const subpages = defineComponent({
      type: 'subpages',
      props: field.object({
        pages: documentQuery(
          { page: pageMeta, post: postMeta },
          { fields: ['description'] },
        ),
      }),
    })
    type Item = NonNullable<
      PropsOf<typeof subpages>['pages']['data']
    >['items'][number]
    expectTypeOf<Item['type']>().toEqualTypeOf<'page' | 'post'>()
    expectTypeOf<Item['data']>().toEqualTypeOf<{ description: string }>()
  })
})

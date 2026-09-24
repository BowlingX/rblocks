import type { UiSchema } from '@rjsf/utils'

import { createIntl } from 'react-intl'
import { describe, expect, test } from 'vitest'

import {
  buildCreateDocumentSourceSchemaProps,
  type CreateDocumentSourceFormData,
  initialSourceFormData,
  readSourceSelection,
} from './create-document-source-schema.js'

const intl = createIntl({ locale: 'en' })

const documentTypes = [
  { type: 'page', displayLabel: 'Page' },
  { type: 'post', displayLabel: 'Post' },
]

describe('buildCreateDocumentSourceDefinition', () => {
  test('produces a flat name/slug/type schema when no templates exist', () => {
    const { jsonSchema, uiSchema } = buildCreateDocumentSourceSchemaProps(
      intl,
      documentTypes,
      false,
    )

    expect(jsonSchema.properties).toHaveProperty('name')
    expect(jsonSchema.properties).toHaveProperty('slug')
    expect(jsonSchema.properties).toHaveProperty('type')
    expect(jsonSchema.properties).not.toHaveProperty('source')
    expect(uiSchema).not.toHaveProperty('source')
  })

  test('wraps the type/template choice in a boolean-discriminated source union when templates exist', () => {
    const { jsonSchema } = buildCreateDocumentSourceSchemaProps(
      intl,
      documentTypes,
      true,
    )

    const source = jsonSchema.properties?.['source'] as {
      properties?: Record<string, { type?: string }>
      dependencies?: Record<string, { oneOf?: unknown[] }>
    }
    expect(source.properties?.['useTemplate']?.type).toBe('boolean')
    expect(source.dependencies?.['useTemplate']?.oneOf).toHaveLength(2)
  })

  test('renders the template branch through the templateTreeSelect custom control', () => {
    const { uiSchema } = buildCreateDocumentSourceSchemaProps(
      intl,
      documentTypes,
      true,
    )

    const sourceUi = uiSchema['source'] as UiSchema
    const templateUi = sourceUi['templateId'] as UiSchema
    expect(templateUi['ui:widget']).toBe('CustomControlWidget')
    expect(
      (templateUi['ui:options'] as { controlName?: string }).controlName,
    ).toBe('templateTreeSelect')
  })
})

describe('initialSourceFormData', () => {
  test('flat shape with the first type when no templates exist', () => {
    expect(initialSourceFormData(documentTypes, false, 'root')).toEqual({
      name: '',
      parent: 'root',
      slug: '',
      type: 'page',
    })
  })

  test('nested source defaulting to the blank branch when templates exist', () => {
    expect(initialSourceFormData(documentTypes, true, 'root')).toEqual({
      name: '',
      parent: 'root',
      slug: '',
      source: { useTemplate: false, type: 'page' },
    })
  })

  test('omits the type when there are no document types', () => {
    expect(initialSourceFormData([], true, 'root')).toEqual({
      name: '',
      parent: 'root',
      slug: '',
      source: { useTemplate: false },
    })
  })
})

describe('readSourceSelection', () => {
  test('reads the type from a flat (no-template) form', () => {
    expect(
      readSourceSelection({
        name: 'a',
        parent: 'root',
        slug: 'a',
        type: 'page',
      } as CreateDocumentSourceFormData),
    ).toEqual({ type: 'page', templateId: null })
  })

  test('reads the type from the blank branch of the source union', () => {
    expect(
      readSourceSelection({
        name: 'a',
        parent: 'root',
        slug: 'a',
        source: { useTemplate: false, type: 'post' },
      } as CreateDocumentSourceFormData),
    ).toEqual({ type: 'post', templateId: null })
  })

  test('reads the templateId from the template branch of the source union', () => {
    expect(
      readSourceSelection({
        name: 'a',
        parent: 'root',
        slug: 'a',
        source: { useTemplate: true, templateId: 'doc-1' },
      } as CreateDocumentSourceFormData),
    ).toEqual({ type: null, templateId: 'doc-1' })
  })
})

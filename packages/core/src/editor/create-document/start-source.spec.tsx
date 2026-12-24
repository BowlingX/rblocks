import { expect, test } from 'vitest'

import { createTemplateTreeDataSource } from '#cms/template-tree'
import { defineDocument, field } from '#schema'

import { createStartSource, typeStartId } from './start-source.js'

const types = {
  landing: defineDocument({
    type: 'landing',
    displayLabel: 'Landing page',
    meta: field.object({}),
  }),
  post: defineDocument({ type: 'post', meta: field.object({}) }),
}

const row = { icon: null, orderIndex: 'a0', slug: 'x', slugPath: 'x' }
const templates = createTemplateTreeDataSource([
  {
    ...row,
    __typename: 'TemplateFolder',
    rowId: 'folder',
    parentId: null,
    sortPath: 'a0',
    name: 'Campaigns',
    nodeType: 'folder',
  },
  {
    ...row,
    __typename: 'Template',
    rowId: 'winter',
    parentId: 'folder',
    sortPath: 'a0.a0',
    name: 'Winter',
    nodeType: 'template',
    documentId: 'winter-document',
  },
])

const sourceWith = (tree: typeof templates | null) =>
  createStartSource({
    types,
    templates: tree,
    getTemplateLabel: ({ name }) => name,
    labels: { blank: 'Blank', templates: 'Templates' },
  })

test('lists the types alone without templates', () => {
  const source = sourceWith(null)
  const ids = source.getChildren('root')
  expect(ids.map((id) => source.getNode(id)?.label)).toEqual([
    'Landing page',
    'post',
  ])
  expect(source.getNode(ids[0]!)?.start).toEqual({ type: 'landing' })
})

test('puts types and templates under groups that are no choice themselves', () => {
  const source = sourceWith(templates)
  const groups = source.getChildren('root').map((id) => source.getNode(id)!)
  expect(groups.map(({ label, start }) => [label, start])).toEqual([
    ['Blank', null],
    ['Templates', null],
  ])
  expect(source.getChildren(groups[0]!.id)).toEqual(
    ['landing', 'post'].map((type) => typeStartId(type)),
  )
  expect(source.getChildren(groups[1]!.id)).toEqual(['folder'])
})

test('starts from a template by its document id, a folder by nothing', () => {
  const source = sourceWith(templates)
  expect(source.getNode('winter')?.start).toEqual({
    templateId: 'winter-document',
  })
  expect(source.getNode('folder')?.start).toBeNull()
  expect(source.getParent('winter')).toBe('folder')
  expect(source.getParent('folder')).toBe(source.getChildren('root')[1])
})

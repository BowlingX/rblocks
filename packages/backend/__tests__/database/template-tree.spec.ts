import { describe } from 'vitest'

import { defineTypedTreeSuite } from '../helpers/typed-tree-suite.js'

describe('template_tree', () => {
  defineTypedTreeSuite({
    entity: 'template',
    entityPluralTitle: 'Templates',
    treeTable: 'template_tree',
    addNodeFn: 'add_template_node',
    moveNodeFn: 'move_template_node',
    resolvePathFn: 'resolve_template_path',
    documentCheckConstraint: 'template_tree_document_check',
  })
})

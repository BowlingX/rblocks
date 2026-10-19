import type { EditingTarget } from '@rblocks/core/sync/awareness'

import { createPageDocument, type SchemaRegistry } from '@rblocks/core/cms'
import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { heroRegistry } from '#edit/__fixtures__/registry.js'
import { projectSchemaRegistry } from '#registry/project-schema.js'

import type { OpenDocumentEditDeps } from './edit-open-document.js'

import { runOpenDocumentEdit } from './edit-open-document.js'

function fakeEditing() {
  const claims: EditingTarget[][] = []
  return {
    claims,
    presence: {
      hold(targets: EditingTarget[]) {
        claims.push(targets)
        return {
          extend: (more: EditingTarget[]) => claims.push(more),
          settle: () => {},
        }
      },
      dispose: () => {},
    },
  }
}

function makeDeps(overrides: Partial<OpenDocumentEditDeps> = {}) {
  const registry = heroRegistry as SchemaRegistry
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry })
  const editing = fakeEditing()
  const deps: OpenDocumentEditDeps = {
    gql: (() => Promise.reject(new Error('no network'))) as never,
    components: projectSchemaRegistry(registry),
    schemaRegistry: registry,
    documentTypes: [],
    documentTypeRegistry: {},
    editing: editing.presence,
    isReady: () => true,
    current: () => ({ doc, identity: { documentId: 'd1' } }),
    ...overrides,
  }
  return { doc, deps, claims: editing.claims }
}

const addHero = {
  op: 'add_component',
  parent: 'root',
  type: 'hero',
  props: { title: 'Hi' },
}

describe('runOpenDocumentEdit', () => {
  it('writes into the editor document as one undo step with agent markers', async () => {
    const { doc, deps, claims } = makeDeps()
    doc.undoManager.clear()

    const result = await runOpenDocumentEdit(deps, { ops: [addHero] })

    expect(result).toMatchObject({
      structuredContent: { documentId: 'd1', applied: 1 },
    })
    const created = (
      result as { structuredContent: { created: { id: string }[] } }
    ).structuredContent.created[0]!
    expect(doc.getNodeType(created.id)).toBe('hero')
    expect(claims.flat()).toEqual([{ node: created.id, via: 'WebMCP' }])
    expect(doc.undoManager.undoStack).toHaveLength(1)
    doc.undoManager.undo()
    expect(doc.getNode(created.id)).toBeNull()
  })

  it('refuses while the document is still syncing', async () => {
    const { deps, doc } = makeDeps({ isReady: () => false })
    const result = await runOpenDocumentEdit(deps, { ops: [addHero] })
    expect(result).toMatchObject({ isError: true })
    expect([...doc.getAllNodeIds()]).toEqual(['root'])
  })

  it('refuses when the editor opens another document while the edit is checked', async () => {
    const { deps, doc } = makeDeps()
    const opened = ['d1', 'd2']
    const result = await runOpenDocumentEdit(
      {
        ...deps,
        current: () => ({ doc, identity: { documentId: opened.shift()! } }),
      },
      { ops: [addHero] },
    )
    expect(result).toMatchObject({ isError: true })
    expect([...doc.getAllNodeIds()]).toEqual(['root'])
  })

  it('refuses malformed arguments before touching the document', async () => {
    const { deps, claims } = makeDeps()
    const result = await runOpenDocumentEdit(deps, { ops: [] })
    expect(result).toMatchObject({ isError: true })
    expect(claims).toHaveLength(0)
  })
})

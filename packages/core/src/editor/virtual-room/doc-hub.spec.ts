import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { type SchemaRegistry, createPageDocument } from '#cms'
import { defineComponent, field } from '#schema'

import { createDocHub, VirtualOrigin } from './doc-hub.js'

const noteSchema = defineComponent({
  type: 'note',
  displayLabel: 'Note',
  props: field.object({
    text: field.string({ label: 'Text' }),
  }),
})

const registry = { note: noteSchema } satisfies SchemaRegistry

function createDoc() {
  const ydoc = new Y.Doc()
  return createPageDocument({ ydoc, registry })
}

function setup() {
  const visitor = createDoc()
  const hub = createDocHub(visitor.ydoc)
  const agent = createDoc()
  const human = createDoc()
  hub.connect(agent.ydoc, new VirtualOrigin('agent'))
  hub.connect(human.ydoc, new VirtualOrigin('human'))
  return { visitor, agent, human, hub }
}

describe('createDocHub', () => {
  it('seeds a late-connecting mirror with the full hub state', () => {
    const visitor = createDoc()
    const nodeId = visitor.addNode('root', 'note', { text: 'existing' })
    const hub = createDocHub(visitor.ydoc)
    const agent = createDoc()
    hub.connect(agent.ydoc, new VirtualOrigin('agent'))

    expect(agent.getNodeField(nodeId, 'text')).toBe('existing')
  })

  it('relays mirror edits to the hub and to every other mirror', () => {
    const { visitor, agent, human } = setup()

    const nodeId = agent.addNode('root', 'note', { text: 'from agent' })

    expect(visitor.getNodeField(nodeId, 'text')).toBe('from agent')
    expect(human.getNodeField(nodeId, 'text')).toBe('from agent')
  })

  it('relays hub edits to every mirror', () => {
    const { visitor, agent, human } = setup()

    const nodeId = visitor.addNode('root', 'note', { text: 'from visitor' })

    expect(agent.getNodeField(nodeId, 'text')).toBe('from visitor')
    expect(human.getNodeField(nodeId, 'text')).toBe('from visitor')
  })

  it('keeps mirror edits out of the visitor undo stack', () => {
    const { visitor, agent } = setup()

    agent.addNode('root', 'note', { text: 'agent' })
    expect(visitor.undoManager.undoStack).toHaveLength(0)

    const ownId = visitor.addNode('root', 'note', { text: 'visitor' })
    expect(visitor.undoManager.undoStack).toHaveLength(1)

    visitor.undoManager.undo()
    expect(visitor.getNode(ownId)).toBeNull()
    expect(visitor.getChildren('root')).toHaveLength(1)
  })

  it('does not echo updates back to their source', () => {
    const { visitor, agent } = setup()

    let hubUpdates = 0
    let agentUpdates = 0
    visitor.ydoc.on('update', () => {
      hubUpdates += 1
    })
    agent.ydoc.on('update', () => {
      agentUpdates += 1
    })

    agent.addNode('root', 'note', { text: 'once' })

    expect(agentUpdates).toBe(1)
    expect(hubUpdates).toBe(1)
  })

  it('stops relaying after detach', () => {
    const { visitor, agent, hub } = setup()

    hub.detach()
    const nodeId = agent.addNode('root', 'note', { text: 'lost' })

    expect(visitor.getNode(nodeId)).toBeNull()

    const visitorNode = visitor.addNode('root', 'note', { text: 'local' })
    expect(agent.getNode(visitorNode)).toBeNull()
  })

  it('stops relaying a single mirror after its disconnect', () => {
    const visitor = createDoc()
    const hub = createDocHub(visitor.ydoc)
    const agent = createDoc()
    const disconnect = hub.connect(agent.ydoc, new VirtualOrigin('agent'))

    disconnect()
    const nodeId = agent.addNode('root', 'note', { text: 'lost' })

    expect(visitor.getNode(nodeId)).toBeNull()
  })
})

import { beforeEach, describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import { MAX_ROOMS_PER_SOCKET } from '#sync/room-limit'

import { testDocumentTypes, testRegistry } from './__tests__/fixtures.js'
import { createPageDocument } from './document.js'

function getSymbolPageDocument(
  parentDoc: ReturnType<typeof createPageDocument<typeof testRegistry>>,
  symbolId: string,
  registry: typeof testRegistry,
) {
  const symbolYdoc = parentDoc.getSymbolDoc(symbolId)
  if (!symbolYdoc) throw new Error(`Symbol "${symbolId}" not found`)
  return createPageDocument({ ydoc: symbolYdoc, registry })
}

function getSymbolContentId(
  symbolDoc: ReturnType<typeof createPageDocument<typeof testRegistry>>,
) {
  const children = symbolDoc.getChildren('root')
  if (children.length !== 1)
    throw new Error(`Expected 1 root child, got ${children.length}`)
  return children[0]!
}

describe('PageDocument Symbols', () => {
  let ydoc: Y.Doc
  let doc: ReturnType<typeof createPageDocument<typeof testRegistry>>

  beforeEach(() => {
    ydoc = new Y.Doc()
    doc = createPageDocument({ ydoc, registry: testRegistry })
  })

  it('tells listeners when a replaced symbol doc drops its page document', () => {
    const textId = doc.addNode('root', 'text', { content: 'Hello' })
    const { symbolId } = doc.createSymbolFromNode(textId)
    expect(doc.getSymbolPageDoc(symbolId)).not.toBeNull()

    const ready: string[] = []
    doc.onSymbolDocReady((id) => ready.push(id))
    ydoc.getMap<Y.Doc>('symbols').set(symbolId, new Y.Doc({ guid: symbolId }))

    expect(ready).toEqual([symbolId])
    expect(doc.getSymbolPageDoc(symbolId)).toBeNull()
  })

  describe('createSymbolFromNode', () => {
    it('should convert a simple node into a symbol', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })

      const { symbolId, refNodeId } = doc.createSymbolFromNode(textId)

      expect(symbolId).toBeTruthy()
      expect(refNodeId).toBeTruthy()

      expect(doc.isSymbolRef(refNodeId)).toBe(true)
      expect(doc.getSymbolRefId(refNodeId)).toBe(symbolId)
      expect(doc.getNode(textId)).toBeNull()

      const symbolDoc = getSymbolPageDocument(doc, symbolId, testRegistry)
      const contentId = getSymbolContentId(symbolDoc)
      expect(symbolDoc.getNode(contentId)?.type).toBe('text')
      const props = symbolDoc.getNodeProps(contentId) as { content: string }
      expect(props.content).toBe('Hello')
    })

    it('should convert a node with slots and children into a symbol', () => {
      const stackId = doc.addNode('root', 'stack', { gap: 8 })
      doc.addNode(`${stackId}:children`, 'text', { content: 'Child 1' })
      doc.addNode(`${stackId}:children`, 'text', { content: 'Child 2' })

      const { symbolId } = doc.createSymbolFromNode(stackId)

      const symbolDoc = getSymbolPageDocument(doc, symbolId, testRegistry)
      const contentId = getSymbolContentId(symbolDoc)
      expect(symbolDoc.getNode(contentId)?.type).toBe('stack')

      const rootProps = symbolDoc.getNodeProps(contentId) as { gap: number }
      expect(rootProps.gap).toBe(8)

      const slotChildren = symbolDoc.getChildren(`${contentId}:children`)
      expect(slotChildren).toHaveLength(2)

      const child1Props = symbolDoc.getNodeProps(slotChildren[0]!) as {
        content: string
      }
      const child2Props = symbolDoc.getNodeProps(slotChildren[1]!) as {
        content: string
      }
      expect(child1Props.content).toBe('Child 1')
      expect(child2Props.content).toBe('Child 2')
    })

    it('should convert a node with nested slots into a symbol', () => {
      const twoColId = doc.addNode('root', 'twoColumns', { gap: 'large' })
      doc.addNode(`${twoColId}:left`, 'text', { content: 'Left' })
      doc.addNode(`${twoColId}:right`, 'text', { content: 'Right' })

      const { symbolId } = doc.createSymbolFromNode(twoColId)

      const symbolDoc = getSymbolPageDocument(doc, symbolId, testRegistry)
      const contentId = getSymbolContentId(symbolDoc)
      expect(symbolDoc.getNode(contentId)?.type).toBe('twoColumns')

      const leftChildren = symbolDoc.getChildren(`${contentId}:left`)
      const rightChildren = symbolDoc.getChildren(`${contentId}:right`)
      expect(leftChildren).toHaveLength(1)
      expect(rightChildren).toHaveLength(1)

      const leftProps = symbolDoc.getNodeProps(leftChildren[0]!) as {
        content: string
      }
      const rightProps = symbolDoc.getNodeProps(rightChildren[0]!) as {
        content: string
      }
      expect(leftProps.content).toBe('Left')
      expect(rightProps.content).toBe('Right')
    })

    it('should preserve order when replacing node with symbol ref', () => {
      const textId1 = doc.addNode('root', 'text', { content: 'First' })
      const stackId = doc.addNode('root', 'stack', { gap: 8 })
      const textId3 = doc.addNode('root', 'text', { content: 'Third' })

      const { refNodeId } = doc.createSymbolFromNode(stackId)

      const children = doc.getChildren('root')
      expect(children).toEqual([textId1, refNodeId, textId3])
    })

    it('should preserve order when converting the first node', () => {
      const textId1 = doc.addNode('root', 'text', { content: 'First' })
      const textId2 = doc.addNode('root', 'text', { content: 'Second' })

      const { refNodeId } = doc.createSymbolFromNode(textId1)

      const children = doc.getChildren('root')
      expect(children).toEqual([refNodeId, textId2])
    })

    it('should throw when trying to create symbol from $slot node', () => {
      const stackId = doc.addNode('root', 'stack', { gap: 8 })
      const slotId = `${stackId}:children`

      expect(() => doc.createSymbolFromNode(slotId)).toThrow(
        'Cannot create symbol from "$slot" node',
      )
    })

    it('should throw when trying to create symbol from $symbol-ref node', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })
      const { refNodeId } = doc.createSymbolFromNode(textId)

      expect(() => doc.createSymbolFromNode(refNodeId)).toThrow(
        'Cannot create symbol from "$symbol-ref" node',
      )
    })

    it('should throw for nonexistent node', () => {
      expect(() => doc.createSymbolFromNode('nonexistent')).toThrow(
        'Node "nonexistent" not found',
      )
    })

    it('should register the symbol in getSymbolIds', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })
      expect(doc.getSymbolIds()).toHaveLength(0)

      const { symbolId } = doc.createSymbolFromNode(textId)
      expect(doc.getSymbolIds()).toContain(symbolId)
    })

    it('should convert deeply nested structure', () => {
      const stack1 = doc.addNode('root', 'stack', { gap: 4 })
      const stack2 = doc.addNode(`${stack1}:children`, 'stack', { gap: 8 })
      doc.addNode(`${stack2}:children`, 'text', { content: 'Deep' })

      const { symbolId } = doc.createSymbolFromNode(stack1)

      const symbolDoc = getSymbolPageDocument(doc, symbolId, testRegistry)
      const contentId = getSymbolContentId(symbolDoc)
      const innerStackChildren = symbolDoc.getChildren(`${contentId}:children`)
      expect(innerStackChildren).toHaveLength(1)

      const innerStack = innerStackChildren[0]!
      const deepChildren = symbolDoc.getChildren(`${innerStack}:children`)
      expect(deepChildren).toHaveLength(1)

      const deepProps = symbolDoc.getNodeProps(deepChildren[0]!) as {
        content: string
      }
      expect(deepProps.content).toBe('Deep')
    })

    it('should create symbol doc with standard document structure', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })
      const { symbolId } = doc.createSymbolFromNode(textId)

      const symbolDoc = getSymbolPageDocument(doc, symbolId, testRegistry)
      expect(symbolDoc.getNode('root')?.type).toBeUndefined()
      expect(symbolDoc.getChildren('root')).toHaveLength(1)
    })
  })

  describe('addSymbolRef', () => {
    it('should add a symbol reference node', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })
      const { symbolId } = doc.createSymbolFromNode(textId)

      const refId = doc.addSymbolRef('root', symbolId)

      expect(doc.isSymbolRef(refId)).toBe(true)
      expect(doc.getSymbolRefId(refId)).toBe(symbolId)
      expect(doc.getChildren('root')).toContain(refId)
    })

    it('should create the subdoc when the symbol is not yet embedded', () => {
      const symbolId = crypto.randomUUID()

      const refId = doc.addSymbolRef('root', symbolId)

      expect(doc.isSymbolRef(refId)).toBe(true)
      expect(doc.getSymbolRefId(refId)).toBe(symbolId)
      expect(doc.getSymbolDoc(symbolId)).not.toBeNull()
    })

    it('should set the node name when provided', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })
      const { symbolId } = doc.createSymbolFromNode(textId)

      const refId = doc.addSymbolRef('root', symbolId, 'My Symbol')

      expect(doc.getNodeName(refId)).toBe('My Symbol')
    })

    it('should throw when referencing the containing document itself', () => {
      expect(() => doc.addSymbolRef('root', ydoc.guid)).toThrow(
        'Cannot reference a symbol within itself',
      )
    })

    it('should allow multiple refs to the same symbol', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })
      const { symbolId } = doc.createSymbolFromNode(textId)

      const ref1 = doc.addSymbolRef('root', symbolId)
      const ref2 = doc.addSymbolRef('root', symbolId)

      expect(ref1).not.toBe(ref2)
      expect(doc.getSymbolRefId(ref1)).toBe(symbolId)
      expect(doc.getSymbolRefId(ref2)).toBe(symbolId)
    })
  })

  describe('addSymbolRefRelativeTo', () => {
    it('should insert a symbol ref before a target node', () => {
      const textId = doc.addNode('root', 'text', { content: 'Source' })
      const { symbolId, refNodeId } = doc.createSymbolFromNode(textId)
      const anchorId = doc.addNode('root', 'text', { content: 'Anchor' })

      const refId = doc.addSymbolRefRelativeTo(anchorId, 'before', symbolId)

      expect(doc.isSymbolRef(refId)).toBe(true)
      expect(doc.getChildren('root')).toEqual([refNodeId, refId, anchorId])
    })

    it('should insert a symbol ref after a target node and set its name', () => {
      const textId = doc.addNode('root', 'text', { content: 'Source' })
      const { symbolId, refNodeId } = doc.createSymbolFromNode(textId)
      const anchorId = doc.addNode('root', 'text', { content: 'Anchor' })

      const refId = doc.addSymbolRefRelativeTo(
        anchorId,
        'after',
        symbolId,
        'Header',
      )

      expect(doc.getNodeName(refId)).toBe('Header')
      expect(doc.getChildren('root')).toEqual([refNodeId, anchorId, refId])
    })
  })

  describe('unlinkSymbol', () => {
    it('should replace symbol ref with copied content', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })
      const { symbolId, refNodeId } = doc.createSymbolFromNode(textId)

      const newNodeId = doc.unlinkSymbol(refNodeId)[0]!

      expect(doc.getNode(refNodeId)).toBeNull()
      expect(doc.getNode(newNodeId)?.type).toBe('text')

      const props = doc.getNodeProps(newNodeId) as { content: string }
      expect(props.content).toBe('Hello')

      expect(doc.getSymbolDoc(symbolId)).not.toBeNull()
    })

    it('should copy nested structure on unlink', () => {
      const stackId = doc.addNode('root', 'stack', { gap: 8 })
      doc.addNode(`${stackId}:children`, 'text', { content: 'Child 1' })
      doc.addNode(`${stackId}:children`, 'text', { content: 'Child 2' })

      const { refNodeId } = doc.createSymbolFromNode(stackId)
      const newNodeId = doc.unlinkSymbol(refNodeId)[0]!

      expect(doc.getNode(newNodeId)?.type).toBe('stack')
      const slotChildren = doc.getChildren(`${newNodeId}:children`)
      expect(slotChildren).toHaveLength(2)

      const child1Props = doc.getNodeProps(slotChildren[0]!) as {
        content: string
      }
      const child2Props = doc.getNodeProps(slotChildren[1]!) as {
        content: string
      }
      expect(child1Props.content).toBe('Child 1')
      expect(child2Props.content).toBe('Child 2')
    })

    it('should preserve order when unlinking', () => {
      const textId1 = doc.addNode('root', 'text', { content: 'First' })
      const textId2 = doc.addNode('root', 'text', { content: 'Second' })
      const textId3 = doc.addNode('root', 'text', { content: 'Third' })

      const { refNodeId } = doc.createSymbolFromNode(textId2)
      const newNodeId = doc.unlinkSymbol(refNodeId)[0]!

      const children = doc.getChildren('root')
      expect(children).toEqual([textId1, newNodeId, textId3])
    })

    it('should throw for nonexistent node', () => {
      expect(() => doc.unlinkSymbol('nonexistent')).toThrow(
        'Node "nonexistent" not found',
      )
    })

    it('should throw for non-symbol-ref node', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })

      expect(() => doc.unlinkSymbol(textId)).toThrow(
        `Node "${textId}" is not a symbol reference`,
      )
    })

    it('should not remove the symbol doc (other refs may exist)', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })
      const { symbolId, refNodeId } = doc.createSymbolFromNode(textId)
      const ref2 = doc.addSymbolRef('root', symbolId)

      doc.unlinkSymbol(refNodeId)

      expect(doc.getSymbolDoc(symbolId)).not.toBeNull()
      expect(doc.isSymbolRef(ref2)).toBe(true)
    })

    it('should handle multi-slot components', () => {
      const twoColId = doc.addNode('root', 'twoColumns', { gap: 'large' })
      doc.addNode(`${twoColId}:left`, 'text', { content: 'Left' })
      doc.addNode(`${twoColId}:right`, 'text', { content: 'Right' })

      const { refNodeId } = doc.createSymbolFromNode(twoColId)
      const newNodeId = doc.unlinkSymbol(refNodeId)[0]!

      expect(doc.getNode(newNodeId)?.type).toBe('twoColumns')
      const leftChildren = doc.getChildren(`${newNodeId}:left`)
      const rightChildren = doc.getChildren(`${newNodeId}:right`)
      expect(leftChildren).toHaveLength(1)
      expect(rightChildren).toHaveLength(1)

      const leftProps = doc.getNodeProps(leftChildren[0]!) as {
        content: string
      }
      const rightProps = doc.getNodeProps(rightChildren[0]!) as {
        content: string
      }
      expect(leftProps.content).toBe('Left')
      expect(rightProps.content).toBe('Right')
    })

    it('should copy all root children when symbol has multiple', () => {
      // Create a symbol doc that has multiple root children
      // by creating a symbol from a container, then editing the symbol
      // to add another node at root level
      const stackId = doc.addNode('root', 'stack', { gap: 8 })
      doc.addNode(`${stackId}:children`, 'text', { content: 'Inside stack' })
      const { symbolId, refNodeId } = doc.createSymbolFromNode(stackId)

      // Add a second node to the symbol's root
      const symbolYdoc = doc.getSymbolDoc(symbolId)!
      const symbolDoc = createPageDocument({
        ydoc: symbolYdoc,
        registry: testRegistry,
      })
      symbolDoc.addNode('root', 'text', { content: 'Extra node' })

      const symbolRootChildren = symbolDoc.getChildren('root')
      expect(symbolRootChildren).toHaveLength(2)

      const newNodeIds = doc.unlinkSymbol(refNodeId)

      expect(newNodeIds).toHaveLength(2)
      expect(doc.getNode(newNodeIds[0]!)?.type).toBe('stack')
      expect(doc.getNode(newNodeIds[1]!)?.type).toBe('text')
      expect(
        (doc.getNodeProps(newNodeIds[1]!) as { content: string }).content,
      ).toBe('Extra node')
    })

    it('should preserve order when unlinking symbol with multiple root children', () => {
      const textBefore = doc.addNode('root', 'text', { content: 'Before' })
      const stackId = doc.addNode('root', 'stack', { gap: 8 })
      const textAfter = doc.addNode('root', 'text', { content: 'After' })

      const { symbolId, refNodeId } = doc.createSymbolFromNode(stackId)

      const symbolYdoc = doc.getSymbolDoc(symbolId)!
      const symbolDoc = createPageDocument({
        ydoc: symbolYdoc,
        registry: testRegistry,
      })
      symbolDoc.addNode('root', 'text', { content: 'Second' })

      const newNodeIds = doc.unlinkSymbol(refNodeId)

      const rootChildren = doc.getChildren('root')
      expect(rootChildren).toEqual([
        textBefore,
        newNodeIds[0],
        newNodeIds[1],
        textAfter,
      ])
    })

    it('should migrate nested symbol subdocs when unlinking', () => {
      // Create: root -> stack -> text
      // Then: make stack a symbol
      // Then: inside the symbol, make text a nested symbol
      // Then: unlink the outer symbol
      // Result: the nested symbol ref should still work

      const stackId = doc.addNode('root', 'stack', { gap: 10 })
      doc.addNode(`${stackId}:children`, 'text', {
        content: 'Nested',
      })

      const { symbolId: outerSymbolId, refNodeId: outerRef } =
        doc.createSymbolFromNode(stackId)

      // Now edit the outer symbol and make the text a nested symbol
      const outerSymbolYdoc = doc.getSymbolDoc(outerSymbolId)!
      const outerSymbolDoc = createPageDocument({
        ydoc: outerSymbolYdoc,
        registry: testRegistry,
      })
      const outerContentId = outerSymbolDoc.getChildren('root')[0]!
      const innerTextIds = outerSymbolDoc.getChildren(
        `${outerContentId}:children`,
      )
      const innerTextId = innerTextIds[0]!

      const { symbolId: innerSymbolId } =
        outerSymbolDoc.createSymbolFromNode(innerTextId)

      // Verify: the outer symbol now has a nested symbol ref
      const slotChildren = outerSymbolDoc.getChildren(
        `${outerContentId}:children`,
      )
      expect(outerSymbolDoc.isSymbolRef(slotChildren[0]!)).toBe(true)

      // Unlink the outer symbol
      const newStackId = doc.unlinkSymbol(outerRef)[0]!

      // The inner symbol ref should still be valid
      const newSlotChildren = doc.getChildren(`${newStackId}:children`)
      expect(newSlotChildren).toHaveLength(1)
      expect(doc.isSymbolRef(newSlotChildren[0]!)).toBe(true)

      // The nested symbol's subdoc should now be in the root doc's symbols
      const innerSymbolDoc = doc.getSymbolDoc(innerSymbolId)
      expect(innerSymbolDoc).not.toBeNull()
    })
  })

  describe('getSymbolDoc', () => {
    it('should return null for nonexistent symbol', () => {
      expect(doc.getSymbolDoc('nonexistent')).toBeNull()
    })

    it('should return the symbol Y.Doc', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })
      const { symbolId } = doc.createSymbolFromNode(textId)

      const symbolYdoc = doc.getSymbolDoc(symbolId)
      expect(symbolYdoc).toBeInstanceOf(Y.Doc)
    })

    it('should return a doc that can be used with createPageDocument', () => {
      const stackId = doc.addNode('root', 'stack', { gap: 12 })
      doc.addNode(`${stackId}:children`, 'text', { content: 'Inside' })

      const { symbolId } = doc.createSymbolFromNode(stackId)

      const symbolDoc = getSymbolPageDocument(doc, symbolId, testRegistry)
      const contentId = getSymbolContentId(symbolDoc)
      expect(symbolDoc.getNode(contentId)?.type).toBe('stack')
      expect(symbolDoc.getChildren(`${contentId}:children`)).toHaveLength(1)
    })
  })

  describe('isSymbolRef / getSymbolRefId', () => {
    it('should return false for regular nodes', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })
      expect(doc.isSymbolRef(textId)).toBe(false)
      expect(doc.getSymbolRefId(textId)).toBeNull()
    })

    it('should return false for nonexistent nodes', () => {
      expect(doc.isSymbolRef('nonexistent')).toBe(false)
      expect(doc.getSymbolRefId('nonexistent')).toBeNull()
    })

    it('should return false for $slot nodes', () => {
      const stackId = doc.addNode('root', 'stack', { gap: 8 })
      expect(doc.isSymbolRef(`${stackId}:children`)).toBe(false)
    })
  })

  describe('duplicateNode with symbol ref', () => {
    it('should duplicate a symbol ref node', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })
      const { symbolId, refNodeId } = doc.createSymbolFromNode(textId)

      const dupId = doc.duplicateNode(refNodeId)

      expect(doc.isSymbolRef(dupId)).toBe(true)
      expect(doc.getSymbolRefId(dupId)).toBe(symbolId)
      expect(doc.getChildren('root')).toEqual([refNodeId, dupId])
    })
  })

  describe('deleteNode with symbol ref', () => {
    it('should delete a symbol ref node', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })
      const { refNodeId } = doc.createSymbolFromNode(textId)

      doc.deleteNode(refNodeId)

      expect(doc.getNode(refNodeId)).toBeNull()
      expect(doc.getChildren('root')).not.toContain(refNodeId)
    })
  })

  describe('symbol subdocument independence', () => {
    it('should store symbol as a Y.Doc subdocument', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })
      const { symbolId } = doc.createSymbolFromNode(textId)

      const symbolYdoc = doc.getSymbolDoc(symbolId)
      expect(symbolYdoc).toBeInstanceOf(Y.Doc)
      expect(symbolYdoc!.guid).toBe(symbolId)
    })

    it('should allow editing symbol doc independently', () => {
      const stackId = doc.addNode('root', 'stack', { gap: 8 })
      doc.addNode(`${stackId}:children`, 'text', { content: 'Original' })

      const { symbolId } = doc.createSymbolFromNode(stackId)

      const symbolDoc = getSymbolPageDocument(doc, symbolId, testRegistry)
      const contentId = getSymbolContentId(symbolDoc)
      const children = symbolDoc.getChildren(`${contentId}:children`)
      const childProps = symbolDoc.getNodeProps(children[0]!) as {
        content: string
      }
      childProps.content = 'Modified'

      const freshSymbolDoc = getSymbolPageDocument(doc, symbolId, testRegistry)
      const freshContentId = getSymbolContentId(freshSymbolDoc)
      const freshChildren = freshSymbolDoc.getChildren(
        `${freshContentId}:children`,
      )
      const freshProps = freshSymbolDoc.getNodeProps(freshChildren[0]!) as {
        content: string
      }
      expect(freshProps.content).toBe('Modified')
    })
  })

  describe('symbol ref does not pollute props', () => {
    it('should not store symbolId in props', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })
      const { refNodeId } = doc.createSymbolFromNode(textId)

      const node = doc.getNode(refNodeId)
      expect(node?.props?.['symbolId']).toBeUndefined()
    })

    it('should store symbolId in node metadata', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })
      const { symbolId, refNodeId } = doc.createSymbolFromNode(textId)

      expect(doc.getSymbolRefId(refNodeId)).toBe(symbolId)
    })
  })

  describe('node naming with symbols', () => {
    it('should allow naming a symbol ref node', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })
      const { refNodeId } = doc.createSymbolFromNode(textId)

      doc.setNodeName(refNodeId, 'My Header')
      expect(doc.getNodeName(refNodeId)).toBe('My Header')
    })

    it('should preserve node name when duplicating symbol ref', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })
      const { refNodeId } = doc.createSymbolFromNode(textId)

      doc.setNodeName(refNodeId, 'Named Symbol')
      const dupId = doc.duplicateNode(refNodeId)
      expect(doc.getNodeName(dupId)).toBe('Named Symbol')
    })
  })

  describe('prepareSymbolFromNode / commitPreparedSymbol', () => {
    it('prepare leaves the shared document untouched', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })

      const prepared = doc.prepareSymbolFromNode(textId)

      expect(prepared.symbolId).toBe(prepared.symbolDoc.guid)
      expect(doc.getNode(textId)).not.toBeNull()
      expect(doc.getSymbolIds()).toHaveLength(0)
    })

    it('commit swaps the node and registers the symbol', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })
      const prepared = doc.prepareSymbolFromNode(textId)

      const refNodeId = doc.commitPreparedSymbol(textId, prepared, 'Header')

      expect(refNodeId).not.toBeNull()
      expect(doc.getNode(textId)).toBeNull()
      expect(doc.isSymbolRef(refNodeId!)).toBe(true)
      expect(doc.getSymbolRefId(refNodeId!)).toBe(prepared.symbolId)
      expect(doc.getNodeName(refNodeId!)).toBe('Header')
      expect(doc.getSymbolDoc(prepared.symbolId)).toBe(prepared.symbolDoc)
    })

    it('commit keeps a changed node where the symbol gets no room to sync in', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })
      const symbols = ydoc.getMap<Y.Doc>('symbols')
      for (let i = 1; i < MAX_ROOMS_PER_SOCKET; i++) {
        symbols.set(`symbol-${i}`, new Y.Doc())
      }
      const prepared = doc.prepareSymbolFromNode(textId)
      doc.setNodeField(textId, 'content', 'Changed')

      expect(() => doc.commitPreparedSymbol(textId, prepared)).toThrow(
        'The component changed while its symbol was created',
      )
      expect(doc.getChildren('root')).toEqual([textId])
      expect(doc.getSymbolDoc(prepared.symbolId)).toBeNull()

      doc.setNodeField(textId, 'content', 'Hello')
      expect(doc.commitPreparedSymbol(textId, prepared)).not.toBeNull()
    })

    it('commit returns null when the node no longer exists', () => {
      const textId = doc.addNode('root', 'text', { content: 'Hello' })
      const prepared = doc.prepareSymbolFromNode(textId)
      doc.deleteNode(textId)

      const refNodeId = doc.commitPreparedSymbol(textId, prepared, 'Header')

      expect(refNodeId).toBeNull()
      expect(doc.getSymbolIds()).toHaveLength(0)
      expect(doc.getChildren('root')).toEqual([])
    })
  })

  describe('allowedTypes enforcement', () => {
    it('rejects converting a node whose parent slot does not accept symbol refs', () => {
      const containerId = doc.addNode('root', 'container', { padding: 0 })
      const textId = doc.addNode(`${containerId}:content`, 'text', {
        content: 'Hi',
      })

      expect(() => doc.createSymbolFromNode(textId)).toThrow(
        'Type "$symbol-ref" is not allowed in slot "content" of "container"',
      )
      expect(doc.getNode(textId)).not.toBeNull()
      expect(doc.getSymbolIds()).toHaveLength(0)
    })

    it('rejects converting a top-level node when the root does not accept symbol refs', () => {
      const restricted = createPageDocument({
        ydoc: new Y.Doc(),
        registry: testRegistry,
        type: 'restrictedPage',
        documentTypeRegistry: testDocumentTypes,
      })
      const stackId = restricted.addNode('root', 'stack', { gap: 0 })

      expect(() => restricted.createSymbolFromNode(stackId)).toThrow(
        'not allowed at the root of a "restrictedPage" document',
      )
      expect(restricted.getNode(stackId)).not.toBeNull()
    })

    it('rejects unlinkSymbol when a symbol root child is not allowed at the parent', () => {
      const stackId = doc.addNode('root', 'stack', { gap: 0 })
      const { refNodeId } = doc.createSymbolFromNode(stackId)
      const hostId = doc.addNode('root', 'symbolSlot', {})
      doc.moveNodeRelativeTo(refNodeId, hostId, 'inside', 'content')

      expect(() => doc.unlinkSymbol(refNodeId)).toThrow(
        'Type "stack" is not allowed in slot "content" of "symbolSlot"',
      )
      expect(doc.getNode(refNodeId)).not.toBeNull()
    })

    it('canUnlinkSymbol reflects whether unlinking would violate allowedTypes', () => {
      const stackId = doc.addNode('root', 'stack', { gap: 0 })
      const { refNodeId } = doc.createSymbolFromNode(stackId)

      expect(doc.canUnlinkSymbol(refNodeId)).toBe(true)

      const hostId = doc.addNode('root', 'symbolSlot', {})
      doc.moveNodeRelativeTo(refNodeId, hostId, 'inside', 'content')

      expect(doc.canUnlinkSymbol(refNodeId)).toBe(false)
    })
  })
})

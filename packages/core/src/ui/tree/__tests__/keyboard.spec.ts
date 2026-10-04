import type React from 'react'

import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { FlatTreeNode } from '../use-flat-tree.js'

import { useTreeKeyboard } from '../use-tree-keyboard.js'

function createMockEvent(
  key: string,
  preventDefault = vi.fn(),
  stopPropagation = vi.fn(),
) {
  return {
    key,
    preventDefault,
    stopPropagation,
    ctrlKey: false,
    metaKey: false,
  } as unknown as React.KeyboardEvent
}

function createFlatNodes() {
  return [
    {
      id: 'node-1',
      depth: 0,
      hasChildren: true,
      isExpanded: true,
      parentId: null,
      matchesFilter: true,
      index: 0,
      siblingCount: 3,
    },
    {
      id: 'node-1-1',
      depth: 1,
      hasChildren: false,
      isExpanded: false,
      parentId: 'node-1',
      matchesFilter: true,
      index: 0,
      siblingCount: 2,
    },
    {
      id: 'node-1-2',
      depth: 1,
      hasChildren: false,
      isExpanded: false,
      parentId: 'node-1',
      matchesFilter: true,
      index: 1,
      siblingCount: 2,
    },
    {
      id: 'node-2',
      depth: 0,
      hasChildren: true,
      isExpanded: false,
      parentId: null,
      matchesFilter: true,
      index: 1,
      siblingCount: 3,
    },
    {
      id: 'node-3',
      depth: 0,
      hasChildren: false,
      isExpanded: false,
      parentId: null,
      matchesFilter: true,
      index: 2,
      siblingCount: 3,
    },
  ]
}

describe('useTreeKeyboard', () => {
  let flatNodes: FlatTreeNode[]
  const mocks = {
    setFocusedId: vi.fn<(id: string | null) => void>(),
    setSelectedId: vi.fn<(id: string | null) => void>(),
    expand: vi.fn<(id: string) => void>(),
    collapse: vi.fn<(id: string) => void>(),
    scrollToIndex: vi.fn<(index: number) => void>(),
    onSelectChange: vi.fn<(id: string | null) => void>(),
  }

  const labels: Record<string, string> = {
    'node-1': 'Alpha',
    'node-1-1': 'Beta',
    'node-1-2': 'Bravo',
    'node-2': 'Charlie',
    'node-3': 'Delta',
  }

  const getNodeById = (id: string) => flatNodes.find((n) => n.id === id)
  const getNodeIndex = (id: string) => flatNodes.findIndex((n) => n.id === id)
  const getNodeLabel = (id: string) => labels[id] ?? id

  beforeEach(() => {
    flatNodes = createFlatNodes()
    for (const mock of Object.values(mocks)) mock.mockClear()
  })

  const renderKeyboardHook = (
    focusedId: string | null,
    onNodeActivate?: (id: string) => void,
  ) => {
    return renderHook(() =>
      useTreeKeyboard({
        flatNodes,
        focusedId,
        selectedId: null,
        setFocusedId: mocks.setFocusedId,
        setSelectedId: mocks.setSelectedId,
        expand: mocks.expand,
        collapse: mocks.collapse,
        scrollToIndex: mocks.scrollToIndex,
        onSelectChange: mocks.onSelectChange,
        onNodeActivate,
        getNodeById,
        getNodeLabel,
        getNodeIndex,
      }),
    )
  }

  describe('ArrowDown', () => {
    it('should move focus to next visible node', () => {
      const { result } = renderKeyboardHook('node-1')
      const event = createMockEvent('ArrowDown')

      result.current.handleKeyDown(event)

      expect(event.preventDefault).toHaveBeenCalled()
      expect(mocks.setFocusedId).toHaveBeenCalledWith('node-1-1')
      expect(mocks.scrollToIndex).toHaveBeenCalledWith(1)
    })

    it('should not move past last node', () => {
      const { result } = renderKeyboardHook('node-3')
      const event = createMockEvent('ArrowDown')

      result.current.handleKeyDown(event)

      expect(mocks.setFocusedId).not.toHaveBeenCalled()
    })

    it('should move to first node when no node is focused', () => {
      const { result } = renderKeyboardHook(null)
      const event = createMockEvent('ArrowDown')

      result.current.handleKeyDown(event)

      // With no focused node, currentIndex is -1, so -1 + 1 = 0 (first node)
      expect(mocks.setFocusedId).toHaveBeenCalledWith('node-1')
    })
  })

  describe('ArrowUp', () => {
    it('should move focus to previous visible node', () => {
      const { result } = renderKeyboardHook('node-1-1')
      const event = createMockEvent('ArrowUp')

      result.current.handleKeyDown(event)

      expect(event.preventDefault).toHaveBeenCalled()
      expect(mocks.setFocusedId).toHaveBeenCalledWith('node-1')
      expect(mocks.scrollToIndex).toHaveBeenCalledWith(0)
    })

    it('should not move before first node', () => {
      const { result } = renderKeyboardHook('node-1')
      const event = createMockEvent('ArrowUp')

      result.current.handleKeyDown(event)

      expect(mocks.setFocusedId).not.toHaveBeenCalled()
    })
  })

  describe('ArrowRight', () => {
    it('should expand collapsed node with children', () => {
      const { result } = renderKeyboardHook('node-2')
      const event = createMockEvent('ArrowRight')

      result.current.handleKeyDown(event)

      expect(event.preventDefault).toHaveBeenCalled()
      expect(mocks.expand).toHaveBeenCalledWith('node-2')
    })

    it('should move to first child when expanded', () => {
      const { result } = renderKeyboardHook('node-1')
      const event = createMockEvent('ArrowRight')

      result.current.handleKeyDown(event)

      // node-1 is expanded, so should move to first child
      expect(mocks.setFocusedId).toHaveBeenCalledWith('node-1-1')
    })

    it('should do nothing on leaf node', () => {
      const { result } = renderKeyboardHook('node-3')
      const event = createMockEvent('ArrowRight')

      result.current.handleKeyDown(event)

      expect(mocks.expand).not.toHaveBeenCalled()
      expect(mocks.setFocusedId).not.toHaveBeenCalled()
    })
  })

  describe('ArrowLeft', () => {
    it('should collapse expanded node', () => {
      const { result } = renderKeyboardHook('node-1')
      const event = createMockEvent('ArrowLeft')

      result.current.handleKeyDown(event)

      expect(event.preventDefault).toHaveBeenCalled()
      expect(mocks.collapse).toHaveBeenCalledWith('node-1')
    })

    it('should move to parent when collapsed or leaf', () => {
      const { result } = renderKeyboardHook('node-1-1')
      const event = createMockEvent('ArrowLeft')

      result.current.handleKeyDown(event)

      expect(mocks.setFocusedId).toHaveBeenCalledWith('node-1')
    })

    it('should do nothing on root collapsed node', () => {
      const { result } = renderKeyboardHook('node-2')
      const event = createMockEvent('ArrowLeft')

      result.current.handleKeyDown(event)

      // node-2 is collapsed and has no parent
      expect(mocks.collapse).not.toHaveBeenCalled()
      expect(mocks.setFocusedId).not.toHaveBeenCalled()
    })
  })

  describe('Enter/Space', () => {
    it('should select focused node on Enter', () => {
      const { result } = renderKeyboardHook('node-1')
      const event = createMockEvent('Enter')

      result.current.handleKeyDown(event)

      expect(event.preventDefault).toHaveBeenCalled()
      expect(mocks.setSelectedId).toHaveBeenCalledWith('node-1')
      expect(mocks.onSelectChange).toHaveBeenCalledWith('node-1')
    })

    it('should select focused node on Space', () => {
      const { result } = renderKeyboardHook('node-2')
      const event = createMockEvent(' ')

      result.current.handleKeyDown(event)

      expect(mocks.setSelectedId).toHaveBeenCalledWith('node-2')
      expect(mocks.onSelectChange).toHaveBeenCalledWith('node-2')
    })

    it('should do nothing when no node is focused', () => {
      const { result } = renderKeyboardHook(null)
      const event = createMockEvent('Enter')

      result.current.handleKeyDown(event)

      expect(mocks.setSelectedId).not.toHaveBeenCalled()
      expect(mocks.onSelectChange).not.toHaveBeenCalled()
    })
  })

  describe('Home/End', () => {
    it('should move to first node on Home', () => {
      const { result } = renderKeyboardHook('node-3')
      const event = createMockEvent('Home')

      result.current.handleKeyDown(event)

      expect(event.preventDefault).toHaveBeenCalled()
      expect(mocks.setFocusedId).toHaveBeenCalledWith('node-1')
      expect(mocks.scrollToIndex).toHaveBeenCalledWith(0)
    })

    it('should move to last node on End', () => {
      const { result } = renderKeyboardHook('node-1')
      const event = createMockEvent('End')

      result.current.handleKeyDown(event)

      expect(event.preventDefault).toHaveBeenCalled()
      expect(mocks.setFocusedId).toHaveBeenCalledWith('node-3')
      expect(mocks.scrollToIndex).toHaveBeenCalledWith(4)
    })

    it('should handle empty tree', () => {
      flatNodes = []
      const { result } = renderKeyboardHook(null)

      result.current.handleKeyDown(createMockEvent('Home'))
      result.current.handleKeyDown(createMockEvent('End'))

      expect(mocks.setFocusedId).not.toHaveBeenCalled()
    })
  })

  describe('* (expand all siblings)', () => {
    it('should expand all siblings at root level', () => {
      // Make node-1 collapsed too
      flatNodes[0]!.isExpanded = false

      const { result } = renderKeyboardHook('node-1')
      const event = createMockEvent('*')

      result.current.handleKeyDown(event)

      expect(event.preventDefault).toHaveBeenCalled()
      // node-1 and node-2 have children and are collapsed
      expect(mocks.expand).toHaveBeenCalledWith('node-1')
      expect(mocks.expand).toHaveBeenCalledWith('node-2')
    })

    it('should expand all siblings at nested level', () => {
      // Create siblings at depth 1 with children
      flatNodes[1]!.hasChildren = true
      flatNodes[2]!.hasChildren = true

      const { result } = renderKeyboardHook('node-1-1')
      const event = createMockEvent('*')

      result.current.handleKeyDown(event)

      expect(mocks.expand).toHaveBeenCalledWith('node-1-1')
      expect(mocks.expand).toHaveBeenCalledWith('node-1-2')
    })
  })

  describe('type-ahead search', () => {
    it('should focus the next node whose label starts with the typed character', () => {
      const { result } = renderKeyboardHook('node-1')

      result.current.handleKeyDown(createMockEvent('c'))

      expect(mocks.setFocusedId).toHaveBeenCalledWith('node-2')
    })

    it('should match the accumulated query against labels', () => {
      const { result } = renderKeyboardHook('node-1')

      result.current.handleKeyDown(createMockEvent('b'))
      result.current.handleKeyDown(createMockEvent('r'))

      expect(mocks.setFocusedId).toHaveBeenLastCalledWith('node-1-2')
    })

    it('should ignore control/meta key combinations', () => {
      const { result } = renderKeyboardHook('node-1')
      const event = {
        key: 'c',
        preventDefault: vi.fn(),
        ctrlKey: true,
        metaKey: false,
      } as unknown as React.KeyboardEvent

      result.current.handleKeyDown(event)

      expect(mocks.setFocusedId).not.toHaveBeenCalled()
    })
  })

  describe('onNodeActivate (custom activation)', () => {
    it('should call onNodeActivate instead of select on Enter', () => {
      const onNodeActivate = vi.fn<(id: string) => void>()
      const { result } = renderKeyboardHook('node-1', onNodeActivate)

      result.current.handleKeyDown(createMockEvent('Enter'))

      expect(onNodeActivate).toHaveBeenCalledWith('node-1')
      expect(mocks.setSelectedId).not.toHaveBeenCalled()
      expect(mocks.onSelectChange).not.toHaveBeenCalled()
    })

    it('should call onNodeActivate on Space', () => {
      const onNodeActivate = vi.fn<(id: string) => void>()
      const { result } = renderKeyboardHook('node-2', onNodeActivate)

      result.current.handleKeyDown(createMockEvent(' '))

      expect(onNodeActivate).toHaveBeenCalledWith('node-2')
      expect(mocks.setSelectedId).not.toHaveBeenCalled()
    })
  })

  describe('handleSearchKeyDown (combobox-style search nav)', () => {
    it('should focus the first node on ArrowDown when nothing is focused', () => {
      const { result } = renderKeyboardHook(null)
      const event = createMockEvent('ArrowDown')

      result.current.handleSearchKeyDown(event)

      expect(event.preventDefault).toHaveBeenCalled()
      expect(mocks.setFocusedId).toHaveBeenCalledWith('node-1')
    })

    it('should move to the next node on ArrowDown', () => {
      const { result } = renderKeyboardHook('node-1')

      result.current.handleSearchKeyDown(createMockEvent('ArrowDown'))

      expect(mocks.setFocusedId).toHaveBeenCalledWith('node-1-1')
    })

    it('should move to the previous node on ArrowUp', () => {
      const { result } = renderKeyboardHook('node-1-1')

      result.current.handleSearchKeyDown(createMockEvent('ArrowUp'))

      expect(mocks.setFocusedId).toHaveBeenCalledWith('node-1')
    })

    it('should not move above the first node on ArrowUp', () => {
      const { result } = renderKeyboardHook('node-1')

      result.current.handleSearchKeyDown(createMockEvent('ArrowUp'))

      expect(mocks.setFocusedId).not.toHaveBeenCalled()
    })

    it('should activate the focused node on Enter (default select)', () => {
      const { result } = renderKeyboardHook('node-2')
      const event = createMockEvent('Enter')

      result.current.handleSearchKeyDown(event)

      expect(event.preventDefault).toHaveBeenCalled()
      expect(mocks.setSelectedId).toHaveBeenCalledWith('node-2')
      expect(mocks.onSelectChange).toHaveBeenCalledWith('node-2')
    })

    it('should route Enter to onNodeActivate when provided', () => {
      const onNodeActivate = vi.fn<(id: string) => void>()
      const { result } = renderKeyboardHook('node-2', onNodeActivate)

      result.current.handleSearchKeyDown(createMockEvent('Enter'))

      expect(onNodeActivate).toHaveBeenCalledWith('node-2')
      expect(mocks.setSelectedId).not.toHaveBeenCalled()
    })

    it('should ignore printable keys so the input keeps filtering', () => {
      const { result } = renderKeyboardHook('node-1')
      const event = createMockEvent('a')

      result.current.handleSearchKeyDown(event)

      expect(event.preventDefault).not.toHaveBeenCalled()
      expect(mocks.setFocusedId).not.toHaveBeenCalled()
      expect(mocks.setSelectedId).not.toHaveBeenCalled()
    })
  })
})

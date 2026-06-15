import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { createStaticDataSource } from '../adapters/static-data-source.js'
import { useTreeCheckSelection } from '../use-tree-check-selection.js'

function createTree() {
  return createStaticDataSource([
    {
      id: 'a',
      label: 'A',
      children: [
        { id: 'a1', label: 'A1' },
        { id: 'a2', label: 'A2' },
      ],
    },
    {
      id: 'b',
      label: 'B',
      children: [
        {
          id: 'b1',
          label: 'B1',
          children: [{ id: 'b1a', label: 'B1A' }],
        },
      ],
    },
    { id: 'c', label: 'C' },
  ])
}

describe('useTreeCheckSelection', () => {
  it('cascades a parent check down to all descendants', () => {
    const dataSource = createTree()
    const { result } = renderHook(() => useTreeCheckSelection(dataSource))

    act(() => result.current.toggle('a'))

    expect(result.current.getState('a')).toBe('checked')
    expect(result.current.getState('a1')).toBe('checked')
    expect(result.current.getState('a2')).toBe('checked')
  })

  it('derives an indeterminate parent from a partial child selection', () => {
    const dataSource = createTree()
    const { result } = renderHook(() => useTreeCheckSelection(dataSource))

    act(() => result.current.toggle('a1'))

    expect(result.current.getState('a1')).toBe('checked')
    expect(result.current.getState('a2')).toBe('unchecked')
    expect(result.current.getState('a')).toBe('indeterminate')
  })

  it('promotes a parent to checked once every child is checked', () => {
    const dataSource = createTree()
    const { result } = renderHook(() => useTreeCheckSelection(dataSource))

    act(() => result.current.toggle('a1'))
    act(() => result.current.toggle('a2'))

    expect(result.current.getState('a')).toBe('checked')
  })

  it('toggling an indeterminate parent checks the whole subtree', () => {
    const dataSource = createTree()
    const { result } = renderHook(() => useTreeCheckSelection(dataSource))

    act(() => result.current.toggle('a1'))
    expect(result.current.getState('a')).toBe('indeterminate')

    act(() => result.current.toggle('a'))
    expect(result.current.getState('a')).toBe('checked')
    expect(result.current.getState('a2')).toBe('checked')
  })

  it('unchecking a parent clears its subtree', () => {
    const dataSource = createTree()
    const { result } = renderHook(() => useTreeCheckSelection(dataSource))

    act(() => result.current.toggle('a'))
    act(() => result.current.toggle('a'))

    expect(result.current.getState('a')).toBe('unchecked')
    expect(result.current.getState('a1')).toBe('unchecked')
    expect(result.current.value).toEqual([])
  })

  it('emits a compact, top-most value (fully-checked parent collapses its subtree)', () => {
    const dataSource = createTree()
    const onValueChange = vi.fn<(value: string[]) => void>()
    const { result } = renderHook(() =>
      useTreeCheckSelection(dataSource, { onValueChange }),
    )

    act(() => result.current.toggle('a'))

    expect(result.current.value).toEqual(['a'])
    expect(onValueChange).toHaveBeenLastCalledWith(['a'])
  })

  it('collapses a deep fully-checked branch to its top-most node', () => {
    const dataSource = createTree()
    const { result } = renderHook(() => useTreeCheckSelection(dataSource))

    act(() => result.current.toggle('b1a'))

    expect(result.current.getState('b')).toBe('checked')
    expect(result.current.value).toEqual(['b'])
  })

  it('hydrates state from a controlled compact value', () => {
    const dataSource = createTree()
    const { result } = renderHook(() =>
      useTreeCheckSelection(dataSource, { value: ['a'] }),
    )

    expect(result.current.getState('a')).toBe('checked')
    expect(result.current.getState('a1')).toBe('checked')
    expect(result.current.getState('b')).toBe('unchecked')
    expect(result.current.value).toEqual(['a'])
  })

  it('seeds an uncontrolled selection from defaultValue', () => {
    const dataSource = createTree()
    const { result } = renderHook(() =>
      useTreeCheckSelection(dataSource, { defaultValue: ['c'] }),
    )

    expect(result.current.getState('c')).toBe('checked')
    expect(result.current.value).toEqual(['c'])
  })

  it('clears the entire selection', () => {
    const dataSource = createTree()
    const { result } = renderHook(() =>
      useTreeCheckSelection(dataSource, { defaultValue: ['a', 'c'] }),
    )

    act(() => result.current.clear())

    expect(result.current.value).toEqual([])
    expect(result.current.getState('a')).toBe('unchecked')
  })
})

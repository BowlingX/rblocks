import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { useTreeIndependentSelection } from '../use-tree-independent-selection.js'

describe('useTreeIndependentSelection', () => {
  it('toggles a node without cascading to descendants or ancestors', () => {
    const { result } = renderHook(() => useTreeIndependentSelection())

    act(() => result.current.toggle('a'))

    expect(result.current.getState('a')).toBe('checked')
    expect(result.current.getState('a1')).toBe('unchecked')
    expect(result.current.value).toEqual(['a'])
  })

  it('selects a parent and a child independently', () => {
    const { result } = renderHook(() => useTreeIndependentSelection())

    act(() => result.current.toggle('a'))
    act(() => result.current.toggle('a1'))

    expect(result.current.value).toEqual(['a', 'a1'])

    act(() => result.current.toggle('a'))

    expect(result.current.value).toEqual(['a1'])
    expect(result.current.getState('a1')).toBe('checked')
  })

  it('preserves selection order and emits exact ids', () => {
    const onValueChange = vi.fn<(value: string[]) => void>()
    const { result } = renderHook(() =>
      useTreeIndependentSelection({ onValueChange }),
    )

    act(() => result.current.toggle('c'))
    act(() => result.current.toggle('a'))

    expect(result.current.value).toEqual(['c', 'a'])
    expect(onValueChange).toHaveBeenLastCalledWith(['c', 'a'])
  })

  it('keeps ids that are missing from the tree in a controlled value', () => {
    const { result } = renderHook(() =>
      useTreeIndependentSelection({ value: ['gone', 'a'] }),
    )

    expect(result.current.getState('gone')).toBe('checked')
    expect(result.current.value).toEqual(['gone', 'a'])
  })

  it('removes a missing id via toggle while leaving the rest intact', () => {
    const onValueChange = vi.fn<(value: string[]) => void>()
    const { result } = renderHook(() =>
      useTreeIndependentSelection({ value: ['gone', 'a'], onValueChange }),
    )

    act(() => result.current.toggle('gone'))

    expect(onValueChange).toHaveBeenLastCalledWith(['a'])
  })

  it('seeds an uncontrolled selection from defaultValue', () => {
    const { result } = renderHook(() =>
      useTreeIndependentSelection({ defaultValue: ['b'] }),
    )

    expect(result.current.getState('b')).toBe('checked')
    expect(result.current.value).toEqual(['b'])
  })

  it('clears the entire selection', () => {
    const { result } = renderHook(() =>
      useTreeIndependentSelection({ defaultValue: ['a', 'b'] }),
    )

    act(() => result.current.clear())

    expect(result.current.value).toEqual([])
    expect(result.current.getState('a')).toBe('unchecked')
  })
})

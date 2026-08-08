import { describe, expect, it } from 'vitest'

import { createRefRegistry } from './refs.js'

describe('createRefRegistry', () => {
  it('passes through plain node ids and root', () => {
    const refs = createRefRegistry()
    expect(refs.resolve('root')).toBe('root')
    expect(refs.resolve('node-1')).toBe('node-1')
    expect(refs.resolve('node-1:content')).toBe('node-1:content')
  })

  it('resolves aliases and alias slot ids', () => {
    const refs = createRefRegistry()
    refs.set('hero', 'node-42')

    expect(refs.resolve('@hero')).toBe('node-42')
    expect(refs.resolve('@hero:items')).toBe('node-42:items')
  })

  it('resolves unknown aliases to null', () => {
    const refs = createRefRegistry()
    expect(refs.resolve('@missing')).toBeNull()
    expect(refs.resolve('@missing:slot')).toBeNull()
  })
})

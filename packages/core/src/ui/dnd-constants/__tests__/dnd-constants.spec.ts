import { describe, expect, it } from 'vitest'

import {
  acceptDocMoveDrag,
  acceptNodeDrag,
  acceptsDragTypes,
  classifyDrag,
  DRAG_TYPE_CREATE,
  DRAG_TYPE_DOC_MOVE,
  DRAG_TYPE_MOVE,
  readMoveSourceId,
} from '../index.js'

function dataTransfer(values: Record<string, string>) {
  return {
    getData: (type: string) => values[type] ?? '',
  } as DataTransfer
}

describe('acceptNodeDrag', () => {
  it('accepts node moves and component creates', () => {
    expect(acceptNodeDrag([DRAG_TYPE_MOVE])).toBe(true)
    expect(acceptNodeDrag([DRAG_TYPE_CREATE])).toBe(true)
  })

  it('rejects document-row moves', () => {
    expect(acceptNodeDrag([DRAG_TYPE_DOC_MOVE])).toBe(false)
    expect(acceptNodeDrag(['text/plain'])).toBe(false)
  })
})

describe('acceptDocMoveDrag', () => {
  it('accepts only document-row moves', () => {
    expect(acceptDocMoveDrag([DRAG_TYPE_DOC_MOVE])).toBe(true)
  })

  it('rejects canvas/structure node moves and creates', () => {
    expect(acceptDocMoveDrag([DRAG_TYPE_MOVE])).toBe(false)
    expect(acceptDocMoveDrag([DRAG_TYPE_CREATE])).toBe(false)
    expect(acceptDocMoveDrag(['text/plain'])).toBe(false)
  })
})

describe('acceptsDragTypes', () => {
  it('accepts when any listed type is present', () => {
    const accept = acceptsDragTypes(DRAG_TYPE_MOVE, DRAG_TYPE_DOC_MOVE)
    expect(accept([DRAG_TYPE_DOC_MOVE])).toBe(true)
    expect(accept(['text/plain'])).toBe(false)
  })
})

describe('classifyDrag', () => {
  it('classifies external moves against the given move type', () => {
    expect(classifyDrag([DRAG_TYPE_DOC_MOVE], false, DRAG_TYPE_DOC_MOVE)).toBe(
      'externalMove',
    )
    expect(classifyDrag([DRAG_TYPE_DOC_MOVE], false)).toBe('none')
    expect(classifyDrag([DRAG_TYPE_MOVE], false)).toBe('externalMove')
  })

  it('treats internal drags as internal regardless of move type', () => {
    expect(classifyDrag([DRAG_TYPE_DOC_MOVE], true, DRAG_TYPE_DOC_MOVE)).toBe(
      'internal',
    )
  })
})

describe('readMoveSourceId', () => {
  it('reads the source id from the given move type', () => {
    const dt = dataTransfer({ [DRAG_TYPE_DOC_MOVE]: 'row-1' })
    expect(readMoveSourceId(dt, null, DRAG_TYPE_DOC_MOVE)).toBe('row-1')
    expect(readMoveSourceId(dt, null)).toBeNull()
  })

  it('prefers the internal dragged id when present', () => {
    const dt = dataTransfer({ [DRAG_TYPE_MOVE]: 'from-data' })
    expect(readMoveSourceId(dt, 'internal-id')).toBe('internal-id')
  })
})

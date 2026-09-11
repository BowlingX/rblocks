import { describe, expect, it } from 'vitest'

import { isEditorShellPath } from './index.js'

const EDITOR = '/rblocks/editor'

describe('isEditorShellPath', () => {
  it('answers the editor and every route below it', () => {
    expect(isEditorShellPath(EDITOR, EDITOR)).toBe(true)
    expect(isEditorShellPath(EDITOR, `${EDITOR}/documents/1`)).toBe(true)
  })

  it('leaves the re-authentication popup to the network', () => {
    expect(isEditorShellPath(EDITOR, `${EDITOR}/reauth`)).toBe(false)
  })

  it('ignores paths outside the editor', () => {
    expect(isEditorShellPath(EDITOR, '/rblocks/mcp-app')).toBe(false)
    expect(isEditorShellPath(EDITOR, '/rblocks/editor-other')).toBe(false)
  })
})

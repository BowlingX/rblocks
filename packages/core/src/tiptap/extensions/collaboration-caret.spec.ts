import { describe, expect, it } from 'vitest'

import { FALLBACK_AWARENESS_COLOR } from '#sync/awareness-user.js'

import {
  renderCollabCaret,
  renderCollabSelection,
} from './collaboration-caret.js'

const injected = {
  name: 'Mallory',
  color: '#000; background-image: url(https://evil.example/x)',
}

describe('collaboration caret builders', () => {
  it('never puts an unvalidated color into the selection style', () => {
    expect(renderCollabSelection(injected).style).toBe(
      `--blocks-collab-color: ${FALLBACK_AWARENESS_COLOR}`,
    )
    expect(renderCollabSelection({ name: 'A', color: '#123456' }).style).toBe(
      '--blocks-collab-color: #123456',
    )
  })

  it('falls back on the caret element', () => {
    const caret = renderCollabCaret(injected, 7)

    expect(caret.style.getPropertyValue('--blocks-collab-color')).toBe(
      FALLBACK_AWARENESS_COLOR,
    )
  })
})

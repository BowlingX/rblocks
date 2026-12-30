import { useEffect, useEffectEvent } from 'react'

import type { Editor } from '@tiptap/core'

/** Runs `onPress` for a press in the frame the editor is in, which no popup of the page around it hears of. */
export function usePressInFrame(
  editor: Editor,
  enabled: boolean,
  onPress: () => void,
) {
  const press = useEffectEvent(onPress)
  useEffect(() => {
    if (!enabled || editor.isDestroyed) return
    const { ownerDocument } = editor.view.dom
    if (ownerDocument === document) return
    const controller = new AbortController()
    ownerDocument.addEventListener('pointerdown', () => press(), {
      capture: true,
      signal: controller.signal,
    })
    return () => controller.abort()
  }, [editor, enabled])
}

'use client'

import { memo, useEffect, useState, type CSSProperties } from 'react'

import type { DecorationSet } from '@tiptap/pm/view'
import type { Editor } from '@tiptap/react'

import { yCursorPluginKey } from '@tiptap/y-tiptap'
import { cx } from 'cva'
import { createPortal } from 'react-dom'

import type { AwarenessUser } from '#sync/awareness-user.js'

import { useOptionalHocuspocusProvider } from '#sync'

import { collabCaretAnchorName } from './collaboration-caret.js'
import styles from './collaboration-caret.module.css'

interface CaretFlag {
  clientId: number
  name: string
  color: string
  style: CSSProperties
}

interface AwarenessStatesSource {
  getStates?: () => Map<number, { user?: AwarenessUser }>
}

const NO_FLAGS: CaretFlag[] = []

function sameFlags(a: CaretFlag[], b: CaretFlag[]) {
  if (a.length !== b.length) return false
  return a.every((flag, i) => {
    const other = b[i]!
    return (
      flag.clientId === other.clientId &&
      flag.name === other.name &&
      flag.color === other.color
    )
  })
}

function computeFlags(
  editor: Editor,
  awareness: AwarenessStatesSource | null | undefined,
): CaretFlag[] {
  if (editor.isDestroyed) return NO_FLAGS
  const decorations = yCursorPluginKey.getState(editor.state) as
    | DecorationSet
    | undefined
  if (!decorations) return NO_FLAGS
  const widgets = decorations.find().filter((deco) => deco.from === deco.to)
  if (widgets.length === 0) return NO_FLAGS

  const states = awareness?.getStates?.()
  const flags: CaretFlag[] = []
  for (const deco of widgets) {
    const clientId = Number(deco.spec['key'])
    if (!Number.isFinite(clientId)) continue
    const user = states?.get(clientId)?.user
    if (!user) continue
    flags.push({
      clientId,
      name: user.name,
      color: user.color,
      style: {
        positionAnchor: collabCaretAnchorName(clientId),
        '--blocks-collab-color': user.color,
      } as CSSProperties,
    })
  }
  return flags
}

interface RemoteCaretFlagsProps {
  editor: Editor | null
  /** Parent-document portal target, used when the editor renders there. */
  portalContainer?: HTMLElement | null
}

// Flags portal into the editor's own document body: overflow-hidden nodes
// cannot clip them, and canvas pan/zoom applies implicitly because the
// iframe element is transformed as a whole.
export const RemoteCaretFlags = memo(function RemoteCaretFlags({
  editor,
  portalContainer,
}: RemoteCaretFlagsProps) {
  const provider = useOptionalHocuspocusProvider()
  const awareness = provider?.awareness as AwarenessStatesSource | null
  const [flags, setFlags] = useState<CaretFlag[]>(NO_FLAGS)
  const [container, setContainer] = useState<HTMLElement | null>(null)

  useEffect(() => {
    if (!editor || editor.isDestroyed || !awareness) return

    const ownerDocument = editor.view.dom.ownerDocument
    setContainer(
      portalContainer && portalContainer.ownerDocument === ownerDocument
        ? portalContainer
        : ownerDocument.body,
    )

    const update = () => {
      const next = computeFlags(editor, awareness)
      setFlags((prev) => (sameFlags(prev, next) ? prev : next))
    }

    update()
    editor.on('transaction', update)
    return () => {
      editor.off('transaction', update)
      setContainer(null)
      setFlags(NO_FLAGS)
    }
  }, [editor, awareness, portalContainer])

  if (!container) return null

  const isEditorDocument = container.ownerDocument !== globalThis.document

  if (flags.length === 0) return null

  return createPortal(
    <div className={styles['flagLayer']}>
      {flags.map((flag) => (
        <div
          key={flag.clientId}
          className={cx(
            styles['flag'],
            isEditorDocument && styles['flagCanvas'],
          )}
          style={flag.style}
        >
          {flag.name}
        </div>
      ))}
    </div>,
    container,
  )
})

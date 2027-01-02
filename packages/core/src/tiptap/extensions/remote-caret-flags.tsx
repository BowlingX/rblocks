'use client'

import { memo, useEffect, useState, type CSSProperties } from 'react'

import type { DecorationSet } from '@tiptap/pm/view'
import type { Editor } from '@tiptap/react'

import { yCursorPluginKey } from '@tiptap/y-tiptap'
import { cx } from 'cva'
import { isEqual } from 'es-toolkit'
import { createPortal } from 'react-dom'

import { useOptionalHocuspocusProvider } from '#sync'
import { parseAwarenessUser } from '#sync/awareness-user.js'

import { collabCaretAnchorName } from './collaboration-caret.js'
import styles from './collaboration-caret.module.css'

interface CaretFlag {
  clientId: number
  name: string
  color: string
  style: CSSProperties
}

interface AwarenessStatesSource {
  getStates?: () => Map<number, { user?: unknown }>
}

const NO_FLAGS: CaretFlag[] = []

function computeFlags(
  editor: Editor,
  awareness: AwarenessStatesSource | null | undefined,
) {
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
    const user = parseAwarenessUser(states?.get(clientId)?.user)
    if (!user) continue
    flags.push({
      clientId,
      name: user.name,
      color: user.color,
      style: {
        '--blocks-collab-caret': collabCaretAnchorName(clientId),
        '--blocks-collab-name': `--blocks-collab-name-${clientId}`,
        '--blocks-collab-color': user.color,
      } as CSSProperties,
    })
  }
  return flags
}

interface RemoteCaretFlagsProps {
  editor: Editor | null
  /** Keeps the names in the positioned box around them, which has to hold the editor too; else they show over its whole page. */
  isContained?: boolean
}

// On a page the names go into its body: overflow-hidden nodes cannot clip
// them, and canvas pan/zoom applies implicitly because the iframe element is
// transformed as a whole.
export const RemoteCaretFlags = memo(function RemoteCaretFlags({
  editor,
  isContained = false,
}: RemoteCaretFlagsProps) {
  const provider = useOptionalHocuspocusProvider()
  const awareness = provider?.awareness as AwarenessStatesSource | null
  const [flags, setFlags] = useState<CaretFlag[]>(NO_FLAGS)

  useEffect(() => {
    if (!editor || editor.isDestroyed || !awareness) return

    const update = () => {
      const next = computeFlags(editor, awareness)
      setFlags((prev) => (isEqual(prev, next) ? prev : next))
    }

    update()
    editor.on('transaction', update)
    return () => {
      editor.off('transaction', update)
      setFlags(NO_FLAGS)
    }
  }, [editor, awareness])

  if (flags.length === 0 || !editor || editor.isDestroyed) return null

  const names = flags.map(({ clientId, name, style }) => (
    <div key={clientId} className={styles['flag']} style={style}>
      <div className={styles['name']}>{name}</div>
      <div className={styles['corner']} />
    </div>
  ))
  if (isContained) return <div className={styles['flags']}>{names}</div>

  const { ownerDocument } = editor.view.dom
  const isOnCanvas = ownerDocument !== globalThis.document
  return createPortal(
    <div
      className={cx(
        styles['flags'],
        styles['onPage'],
        isOnCanvas && styles['onCanvas'],
      )}
    >
      {names}
    </div>,
    ownerDocument.body,
  )
})

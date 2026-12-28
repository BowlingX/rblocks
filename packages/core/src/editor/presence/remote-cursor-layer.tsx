'use client'

import { type CSSProperties, memo, useMemo } from 'react'

import { cva } from 'cva'

import { useOptionalHocuspocusProvider } from '#sync'
import {
  EXIT_FADE_MS,
  useExitTransition,
  useSettleOnTransitionEnd,
} from '#ui/transition'

import type { PresenceAwareness } from './pointer-presence.js'

import { useDocumentNavigation } from '../document-navigation.js'
import styles from './styles.module.css'
import { useBroadcastPointer } from './use-broadcast-pointer.js'
import { type PlacedPointer, usePlacedPointers } from './use-placed-pointers.js'
import { usePresenceDocKey } from './use-presence-doc-key.js'
import { useRemotePointers } from './use-remote-pointers.js'

const EXIT_DURATION = `${EXIT_FADE_MS}ms`

const cursor = cva({
  base: styles['cursor'],
  variants: {
    phase: { active: '', exiting: styles['cursorExiting'] },
  },
})

const pointerKey = (pointer: PlacedPointer) => String(pointer.clientId)

const RemoteCursor = memo(function RemoteCursor({
  pointer,
  phase,
  onExited,
}: {
  pointer: PlacedPointer
  phase: 'active' | 'exiting'
  onExited: (key: string) => void
}) {
  const style = useMemo(
    () =>
      ({
        transform: `translate(${pointer.x}px, ${pointer.y}px)`,
        '--blocks-collab-color': pointer.color,
        '--blocks-exit-duration': EXIT_DURATION,
      }) as CSSProperties,
    [pointer.x, pointer.y, pointer.color],
  )
  const handleTransitionEnd = useSettleOnTransitionEnd(
    pointerKey(pointer),
    onExited,
  )
  return (
    <div
      className={cursor({ phase })}
      style={style}
      onTransitionEnd={handleTransitionEnd}
    >
      <div className={styles['glyph']}>
        <svg className={styles['arrow']} viewBox="0 0 16 16" aria-hidden="true">
          <path
            d="M0 0L15.5 5.5L9 8.9L5.6 15.5Z"
            fill="var(--blocks-collab-color)"
            stroke="white"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
        <span className={styles['chip']}>{pointer.name}</span>
      </div>
    </div>
  )
})

export const RemoteCursorLayer = memo(function RemoteCursorLayer() {
  const provider = useOptionalHocuspocusProvider()
  const awareness = (provider?.awareness ?? null) as PresenceAwareness | null
  const docKey = usePresenceDocKey()
  const docId = useDocumentNavigation()?.currentDoc.ydoc.guid

  useBroadcastPointer(awareness, { key: docKey, id: docId })

  return <DocScopedCursors key={docKey} awareness={awareness} docKey={docKey} />
})

function DocScopedCursors({
  awareness,
  docKey,
}: {
  awareness: PresenceAwareness | null
  docKey: string
}) {
  const pointers = usePlacedPointers(useRemotePointers(awareness, docKey))
  const { entries, settleExit } = useExitTransition(pointers, {
    keyOf: pointerKey,
  })

  if (entries.length === 0) return null

  return (
    <div className={styles['root']}>
      {entries.map(({ key, item, phase }) => (
        <RemoteCursor
          key={key}
          pointer={item}
          phase={phase}
          onExited={settleExit}
        />
      ))}
    </div>
  )
}

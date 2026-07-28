'use client'

import { type CSSProperties, memo, useMemo } from 'react'

import { useOptionalHocuspocusProvider } from '#sync'

import type { PresenceAwareness, RemotePointer } from './pointer-presence.js'

import styles from './styles.module.css'
import { useBroadcastPointer } from './use-broadcast-pointer.js'
import { usePresenceDocKey } from './use-presence-doc-key.js'
import { useRemotePointers } from './use-remote-pointers.js'

const RemoteCursor = memo(function RemoteCursor({
  pointer,
}: {
  pointer: RemotePointer
}) {
  const style = useMemo(
    () =>
      ({
        transform: `translate(${pointer.x}px, ${pointer.y}px)`,
        '--blocks-collab-color': pointer.color,
      }) as CSSProperties,
    [pointer.x, pointer.y, pointer.color],
  )
  return (
    <div className={styles['cursor']} style={style}>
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

  useBroadcastPointer(awareness, docKey)
  const pointers = useRemotePointers(awareness, docKey)

  if (pointers.length === 0) return null

  return (
    <div className={styles['root']}>
      {pointers.map((pointer) => (
        <RemoteCursor key={pointer.clientId} pointer={pointer} />
      ))}
    </div>
  )
})

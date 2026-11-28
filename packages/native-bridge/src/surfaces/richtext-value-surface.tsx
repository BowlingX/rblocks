'use client'

import { useCallback, useMemo, useRef, useState } from 'react'

import type { CollectionRegistry } from '@rblocks/core/schema'

import type { NativeMessages } from '#protocol'
import type { MessageHandlers } from '#transport'

import { Configured, useBridge, useBridgeHandlers } from '#bridge'
import {
  type ActiveEditor,
  type FieldAssets,
  type FieldEditor,
  type RichtextHost,
  type ShownValue,
  useRichtextBridge,
  ValueEditor,
  valueChanges,
  valueFieldOf,
} from '#richtext'

import { useInsetStyle } from './editor-insets.js'
import styles from './richtext-surface.module.css'

export interface RichtextValueSurfaceProps {
  /** The site's collections, whose items' richtext fields the page edits. */
  collections?: CollectionRegistry | undefined
}

type Handlers = MessageHandlers<NativeMessages>

interface Shown extends ShownValue {
  /** Answers the load once the value shows or another replaced it. */
  answer: () => void
}

interface ValueHost extends RichtextHost {
  /** Hands the host the shown value's editor while it can be edited; returns the release. */
  attach: (editor: FieldEditor, assets: FieldAssets) => () => void
}

function valueHost(): ValueHost {
  let active: ActiveEditor | null = null
  return {
    active: () => active,
    attach(editor: FieldEditor, assets: FieldAssets) {
      const attached = { editor, assets }
      active = attached
      return () => {
        if (active === attached) active = null
      }
    },
    deactivate: () => active?.editor.commands.blur(),
    project: (rect) => rect,
  }
}

function ValueHandlers({ collections }: RichtextValueSurfaceProps) {
  const { runtime } = useBridge()
  const [shown, setShown] = useState<Shown | null>(null)
  const current = useRef<Shown | null>(null)
  const [host] = useState(valueHost)
  useRichtextBridge(host)
  const show = useCallback((next: Shown | null) => {
    const previous = current.current
    previous?.changes.flush()
    previous?.answer()
    current.current = next
    setShown(next)
  }, [])
  const handlers = useMemo<Handlers>(
    () => ({
      'richtext.load': ({ seq, field: ref, value, readOnly }) => {
        const field = valueFieldOf(collections, ref)
        const { promise, resolve } =
          Promise.withResolvers<Record<string, never>>()
        const changes = valueChanges((edited) =>
          runtime.emit('richtext.valueChanged', { seq, value: edited }),
        )
        const answer = () => resolve({})
        show({ seq, ref, value, readOnly, field, changes, answer })
        return promise
      },
      'richtext.flush': () => {
        current.current?.changes.flush()
        return {}
      },
      'richtext.unload': ({ seq }) => {
        if (current.current?.seq === seq) show(null)
        return {}
      },
    }),
    [collections, runtime, show],
  )
  useBridgeHandlers(handlers)
  const style = useInsetStyle()
  if (!shown) return null
  return (
    <div className={styles['root']} style={style}>
      <ValueEditor
        key={shown.seq}
        shown={shown}
        attach={host.attach}
        onShown={shown.answer}
      />
    </div>
  )
}

/**
 * The page native keeps for the richtext fields of collection items, without
 * a document: shows the value `richtext.load` names in the editor's own
 * styles, says `richtext.activated` with its tools while it can be edited,
 * sends its edits as `richtext.valueChanged` and answers native's richtext
 * messages for it. Renders inside `BridgeSession` and an intl provider.
 */
export function RichtextValueSurface(props: RichtextValueSurfaceProps) {
  return (
    <Configured>
      <ValueHandlers {...props} />
    </Configured>
  )
}

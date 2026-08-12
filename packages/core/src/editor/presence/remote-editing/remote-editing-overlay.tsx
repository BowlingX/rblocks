'use client'

import { memo, useCallback, useEffect, useRef, useState } from 'react'

import { type IntlShape, useIntl } from 'react-intl'
import { useShallow } from 'zustand/react/shallow'

import type { PageDocument, SchemaRegistry } from '#cms'

import { useOptionalHocuspocusProvider } from '#sync'
import { useExitTransition } from '#ui/transition'

import type { PresenceAwareness } from '../pointer-presence.js'
import type { MeasuredEditingTarget } from './measure-editing-targets.js'

import { useEditorStore } from '../../editor-store-context.js'
import * as iframeLayoutObserver from '../../iframe-observer.js'
import { scheduleAfterDomUpdate } from '../../utils.js'
import { messages as avatarMessages } from '../presence-avatars.lang.js'
import { usePresenceDocKey } from '../use-presence-doc-key.js'
import {
  measuredKey,
  measureEditingTargets,
  reuseMeasuredTargets,
} from './measure-editing-targets.js'
import { RemoteEditingIndicator } from './remote-editing-indicator.js'
import { messages } from './remote-editing.lang.js'
import {
  type HeldEditingTarget,
  useHeldEditingTargets,
} from './use-held-editing-targets.js'
import { useRemoteEditing } from './use-remote-editing.js'

function labelFor(held: HeldEditingTarget, intl: IntlShape) {
  if (held.parallel) return intl.formatMessage(messages.parallelEdits)
  if (held.kind !== 'agent') return held.name
  if (held.via) {
    return intl.formatMessage(avatarMessages.agentVia, {
      name: held.name,
      client: held.via,
    })
  }
  return intl.formatMessage(avatarMessages.agentUnnamed, { name: held.name })
}

export interface RemoteEditingOverlayProps {
  doc?: PageDocument<SchemaRegistry> | null
}

export const RemoteEditingOverlay = memo(function RemoteEditingOverlay({
  doc,
}: RemoteEditingOverlayProps) {
  const docKey = usePresenceDocKey()
  return <DocScopedOverlay key={docKey} doc={doc} docKey={docKey} />
})

interface DocScopedOverlayProps extends RemoteEditingOverlayProps {
  docKey: string
}

function DocScopedOverlay({ doc, docKey }: DocScopedOverlayProps) {
  const intl = useIntl()
  const provider = useOptionalHocuspocusProvider()
  const awareness = (provider?.awareness ?? null) as PresenceAwareness | null

  const targets = useRemoteEditing(awareness, docKey)
  const held = useHeldEditingTargets(targets)

  const { transformedElementRef, iframes, isCanvasTransforming } =
    useEditorStore(
      useShallow((s) => ({
        transformedElementRef: s.transformedElementRef,
        iframes: s.iframes,
        isCanvasTransforming: s.isCanvasTransforming,
      })),
    )

  const [measured, setMeasured] = useState<MeasuredEditingTarget[]>([])
  const heldRef = useRef<HeldEditingTarget[]>([])
  const docRef = useRef<PageDocument<SchemaRegistry> | null>(null)

  const measure = useCallback(() => {
    const next = transformedElementRef
      ? measureEditingTargets(
          transformedElementRef,
          iframes,
          docRef.current,
          heldRef.current,
        )
      : []
    setMeasured((prev) => reuseMeasuredTargets(prev, next))
  }, [transformedElementRef, iframes])

  useEffect(() => {
    heldRef.current = held
    docRef.current = doc ?? null
    if (isCanvasTransforming) {
      setMeasured((prev) => (prev.length === 0 ? prev : []))
    } else {
      measure()
    }
  }, [held, doc, isCanvasTransforming, measure])

  const pendingMeasureRef = useRef<number | null>(null)
  const scheduleMeasure = useCallback(() => {
    if (pendingMeasureRef.current !== null) return
    pendingMeasureRef.current = requestAnimationFrame(() => {
      pendingMeasureRef.current = null
      measure()
    })
  }, [measure])

  const hasHeld = held.length > 0
  useEffect(() => {
    if (!hasHeld) return
    const ids = [...iframes.keys()]
    for (const id of ids) iframeLayoutObserver.subscribe(id, scheduleMeasure)
    return () => {
      for (const id of ids) {
        iframeLayoutObserver.unsubscribe(id, scheduleMeasure)
      }
      if (pendingMeasureRef.current !== null) {
        cancelAnimationFrame(pendingMeasureRef.current)
        pendingMeasureRef.current = null
      }
    }
  }, [hasHeld, iframes, scheduleMeasure])

  useEffect(() => {
    if (!doc) return
    let cancelScheduled: (() => void) | null = null
    const handleStructureChange = () => {
      cancelScheduled?.()
      cancelScheduled = scheduleAfterDomUpdate(measure)
    }
    doc.tree.observe(handleStructureChange)
    return () => {
      doc.tree.unobserve(handleStructureChange)
      cancelScheduled?.()
    }
  }, [doc, measure])

  const { entries, settleExit } = useExitTransition(measured, {
    keyOf: measuredKey,
    enabled: !isCanvasTransforming,
  })

  if (isCanvasTransforming || entries.length === 0) return null

  return (
    <div aria-hidden="true" data-canvas-overlay="true">
      {entries.map(({ key, item, phase }) => (
        <RemoteEditingIndicator
          key={key}
          transitionKey={key}
          rect={item.rect}
          color={item.held.color}
          phase={phase}
          label={labelFor(item.held, intl)}
          onExited={settleExit}
        />
      ))}
    </div>
  )
}

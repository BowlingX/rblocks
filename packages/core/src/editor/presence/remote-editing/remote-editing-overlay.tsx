'use client'

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { type IntlShape, useIntl } from 'react-intl'
import { useShallow } from 'zustand/react/shallow'

import type { PageDocument, SchemaRegistry } from '#cms'

import { useEditorFrameList } from '#editor/editor-frames-context.jsx'
import { useEditorStore } from '#editor/editor-store-context.jsx'
import { useIframeLayoutMeasure } from '#editor/use-iframe-layout-measure.js'
import { useStructureChangeMeasure } from '#editor/use-structure-change-measure.js'
import { useOptionalHocuspocusProvider } from '#sync'
import { useExitTransition } from '#ui/transition'

import type { PresenceAwareness } from '../pointer-presence.js'
import type { MeasuredEditingTarget } from './measure-editing-targets.js'

import { participantLabel } from '../participant-label.js'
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
  return participantLabel(held, intl)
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

function useMeasuredEditingTargets(
  doc: PageDocument<SchemaRegistry> | null | undefined,
  held: HeldEditingTarget[],
) {
  const { transformedElementRef, iframes, isCanvasTransforming } =
    useEditorStore(
      useShallow((s) => ({
        transformedElementRef: s.transformedElementRef,
        iframes: s.iframes,
        isCanvasTransforming: s.isCanvasTransforming,
      })),
    )

  const frames = useEditorFrameList()
  const frameIds = useMemo(() => frames.map(({ id }) => id), [frames])

  const [measured, setMeasured] = useState<MeasuredEditingTarget[]>([])
  const heldRef = useRef<HeldEditingTarget[]>([])
  const docRef = useRef<PageDocument<SchemaRegistry> | null>(null)

  const measure = useCallback(() => {
    const next = measureEditingTargets(
      { transformedElementRef, iframes },
      docRef.current,
      heldRef.current,
    )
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
  }, [held, doc, isCanvasTransforming, measure, frames])

  useIframeLayoutMeasure(frameIds, measure, held.length > 0)
  useStructureChangeMeasure(doc, measure)

  return { measured, isCanvasTransforming }
}

function DocScopedOverlay({ doc, docKey }: DocScopedOverlayProps) {
  const intl = useIntl()
  const provider = useOptionalHocuspocusProvider()
  const awareness = (provider?.awareness ?? null) as PresenceAwareness | null

  const targets = useRemoteEditing(awareness, docKey)
  const held = useHeldEditingTargets(targets)
  const { measured, isCanvasTransforming } = useMeasuredEditingTargets(
    doc,
    held,
  )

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

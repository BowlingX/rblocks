'use client'

import { useEffect, useRef } from 'react'

import type { Capture } from '#tools/render/target.js'

import type { HostBridge } from '../bridge/host-bridge.js'

import { callToolSafely, messageOf } from '../bridge/host-bridge.js'
import { useHostLink } from '../bridge/host-provider.js'

const SUBMIT_TIMEOUT_MS = 30_000

const submitted = new Set<string>()

const loadCaptureDom = () => import('#app/capture/capture-dom.js')

async function captureAndSubmit(
  bridge: HostBridge,
  captureId: string,
  node: HTMLElement,
) {
  const args = await loadCaptureDom()
    .then(({ captureNode }) => captureNode(node))
    .then(
      (image) => ({ captureId, image }),
      (error: unknown) => ({ captureId, error: messageOf(error) }),
    )
  await callToolSafely(
    bridge,
    'submit_preview_screenshot',
    args,
    SUBMIT_TIMEOUT_MS,
  )
}

function submitOnce(
  bridge: HostBridge | null,
  captureId: string,
  node: HTMLElement | null,
) {
  if (!bridge || !node || submitted.has(captureId)) return
  submitted.add(captureId)
  void captureAndSubmit(bridge, captureId, node)
}

/** Captures the rendered page once per screenshot_preview call; returns the ref for the page root. */
export function usePreviewCapture(
  capture: Capture | undefined,
  ready: boolean,
) {
  const { bridge } = useHostLink()
  const nodeRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!capture) return
    void loadCaptureDom()
    if (ready) submitOnce(bridge, capture.id, nodeRef.current)
  }, [bridge, capture, ready])
  return nodeRef
}

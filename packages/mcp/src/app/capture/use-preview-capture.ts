'use client'

import { useEffect, useRef } from 'react'

import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'

import type { Capture } from '#tools/render/target.js'

import { MAX_CAPTURE_ERROR } from '#tools/render/image-limit.js'

import type { HostBridge } from '../bridge/host-bridge.js'

import { callToolSafely, messageOf } from '../bridge/host-bridge.js'
import { useHostLink } from '../bridge/host-provider.js'
import { textOfToolResult } from '../bridge/tool-result-target.js'

const SUBMIT_TIMEOUT_MS = 30_000

const sent = new WeakMap<HostBridge, Set<string>>()

function once(bridge: HostBridge, key: string, send: () => unknown) {
  const keys = getOrCreate(sent, bridge, () => new Set<string>())
  if (keys.has(key)) return
  keys.add(key)
  void send()
}

const loadCaptureDom = () => import('#app/capture/capture-dom.js')

const call = (
  bridge: HostBridge,
  name: string,
  args: Record<string, unknown>,
) => callToolSafely(bridge, name, args, SUBMIT_TIMEOUT_MS)

const submitError = (bridge: HostBridge, captureId: string, error: string) =>
  call(bridge, 'submit_preview_screenshot', {
    captureId,
    error: error.slice(0, MAX_CAPTURE_ERROR),
  })

async function captureAndSubmit(
  bridge: HostBridge,
  captureId: string,
  node: HTMLElement,
) {
  const outcome = await loadCaptureDom()
    .then(({ captureNode }) => captureNode(node))
    .then(
      (image) =>
        call(bridge, 'submit_preview_screenshot', { captureId, image }),
      (error: unknown) => submitError(bridge, captureId, messageOf(error)),
    )
  if (outcome.isError) {
    await submitError(
      bridge,
      captureId,
      textOfToolResult(outcome) ?? 'The screenshot was not accepted.',
    )
  }
}

function submitOnce(
  bridge: HostBridge,
  captureId: string,
  failure: string | null,
  node: HTMLElement | null,
) {
  const key = `submit:${captureId}`
  if (failure) once(bridge, key, () => submitError(bridge, captureId, failure))
  else if (node)
    once(bridge, key, () => captureAndSubmit(bridge, captureId, node))
}

/**
 * Captures the rendered page once per screenshot_preview call; returns the ref for the page root.
 * The claim tells the reader a view holds the capture; `failure` is why the page will never render, which ends its wait at once.
 */
export function usePreviewCapture(
  capture: Capture | undefined,
  ready: boolean,
  failure: string | null,
) {
  const { bridge } = useHostLink()
  const nodeRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!capture || !bridge) return
    const captureId = capture.id
    once(bridge, `claim:${captureId}`, () =>
      call(bridge, 'claim_preview_screenshot', { captureId }),
    )
    void loadCaptureDom()
    submitOnce(bridge, captureId, failure, ready ? nodeRef.current : null)
  }, [bridge, capture, ready, failure])
  return nodeRef
}

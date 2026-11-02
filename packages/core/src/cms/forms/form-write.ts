import { isEqual } from 'es-toolkit'
import { get } from 'es-toolkit/compat'

import { getFormSnapshot } from '#cms/renderer/props-cache.js'
import { setPath } from '#utils/set-path'

import { mergeFormChanges } from './form-merge.js'

type FormData = Record<string, unknown>
type ProxyTarget = Record<string, unknown>
type FormPath = readonly (string | number)[]

export interface PendingForm {
  formData: FormData
  /** The document as it stood when the form turned invalid. */
  baseline: FormData
}

export interface FormChange {
  formData: FormData
  valid: boolean
  /** The changed field; without one, a valid change writes every top-level key that differs. */
  path: FormPath | undefined
  pending: PendingForm | null
}

function writeKeys(proxy: ProxyTarget, live: FormData, next: FormData) {
  for (const key of new Set([...Object.keys(live), ...Object.keys(next)])) {
    if (isEqual(live[key], next[key])) continue
    if (next[key] === undefined) delete proxy[key]
    else proxy[key] = next[key]
  }
}

function liveForm(proxy: ProxyTarget) {
  return getFormSnapshot(proxy) ?? {}
}

function writeMerged(proxy: ProxyTarget, baseline: FormData, form: FormData) {
  const live = liveForm(proxy)
  writeKeys(proxy, live, mergeFormChanges(baseline, form, live) as FormData)
}

function heldInvalid(
  pending: PendingForm | null,
  proxy: ProxyTarget | null,
  formData: FormData,
): PendingForm {
  const baseline = pending?.baseline ?? (proxy && getFormSnapshot(proxy))
  return { formData, baseline: baseline ?? {} }
}

function writeChange(
  proxy: ProxyTarget,
  path: FormPath | undefined,
  formData: FormData,
) {
  if (path?.length) setPath(proxy, path.map(String), get(formData, path))
  else writeKeys(proxy, liveForm(proxy), formData)
}

/**
 * Writes a form change into the node props behind `proxy` and returns what
 * stays pending. An invalid change is held back; the first valid one after it
 * merges the whole form over edits made elsewhere in the meantime.
 */
export function applyFormChange(
  proxy: ProxyTarget | null,
  { formData, valid, path, pending }: FormChange,
): PendingForm | null {
  if (!valid) return heldInvalid(pending, proxy, formData)
  if (!proxy) return pending
  if (pending) writeMerged(proxy, pending.baseline, formData)
  else writeChange(proxy, path, formData)
  return null
}

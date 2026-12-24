import { createFormSession, type FormSession } from '@rblocks/core/cms/forms'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'

import type { FormTarget, NativeMessages, PayloadOutput } from '#protocol'

import { type FormDocument, formValuesOf, targetKey } from './form-source.js'
import { withoutPreviews } from './richtext-preview.js'
import { validateForm } from './target-form.js'

type Update = PayloadOutput<NativeMessages, 'inspector.update'>

/**
 * Writes values edited in native's inspector through one form session per
 * target, as the web's forms do: an invalid value is held back until a valid
 * one merges the form over edits made elsewhere meanwhile. The form takes each
 * richtext placeholder without the text it came back with. `discard` drops
 * what a target holds back; `subscribe` hears every write and discard;
 * `updateSeq` is the seq of a target's last update it took, also one that
 * failed.
 */
export function createFormWriter(document: FormDocument) {
  const sessions = new Map<string, FormSession>()
  const listeners = new Set<() => void>()
  const seqs = new Map<string, number>()
  const tell = () => {
    for (const listener of listeners) listener()
  }
  return {
    update({ target, value, path, seq }: Update) {
      const key = targetKey(target)
      seqs.set(key, seq)
      const formData = withoutPreviews(value)
      const issues = validateForm(document, target, formData)
      const session = getOrCreate(sessions, key, createFormSession)
      let pending = false
      const valid = issues.length === 0
      const values = formValuesOf(document, target)
      document.doc.ydoc.transact(() => {
        const proxy = valid ? values.write() : values.read()
        pending = session.change(proxy, {
          formData,
          valid,
          path: path ?? 'all',
        })
      })
      if (!pending) sessions.delete(key)
      tell()
      return { issues, pending }
    },
    pendingOf: (target: FormTarget) =>
      sessions.get(targetKey(target))?.formData() ?? null,
    discard(target: FormTarget) {
      if (sessions.delete(targetKey(target))) tell()
    },
    updateSeq: (target: FormTarget) => seqs.get(targetKey(target)) ?? null,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

export type FormWriter = ReturnType<typeof createFormWriter>

'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type {
  ExternalDataStore,
  PageDocument,
  SchemaRegistry,
} from '@rblocks/core/cms'
import type { LookupTransport } from '@rblocks/core/cms/lookups'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'

import type { FormTarget, JsonObject, NativeMessages } from '#protocol'
import type { MessageHandlers } from '#transport'

import { useBridgeHandlers, useEditHandlers, useFrameChannel } from '#bridge'

import {
  describedExternal,
  externalSchema,
  externalStatus,
  type NodeSchema,
  refreshExternal,
} from './external-fields.js'
import { useFormLanguage, useStaleForms } from './form-language.js'
import {
  type FormDocument,
  type FormValues,
  formValuesOf,
  targetKey,
} from './form-source.js'
import { createFormWriter, type FormWriter } from './form-writer.js'
import { useLookupAndColorHandlers } from './lookup-and-color-handlers.js'
import { onSettledEdits, withPreviewsOf } from './richtext-preview.js'
import { describeForm, formValueReader, validateForm } from './target-form.js'

type Doc = PageDocument<SchemaRegistry>

type Store = ExternalDataStore<SchemaRegistry>

type Handlers = MessageHandlers<NativeMessages>

interface InspectorBridgeProps {
  doc: Doc
  /** The types whose properties the document can have; without them, it has no form of its own. */
  documentTypes?: DocumentTypeRegistry | undefined
  /** Loads the external fields; without one, native's refreshes are answered `unsupported`. */
  externalDataStore?: Store | undefined
  /** Runs the lookups of lookup fields; without one, native's lookups are answered `unsupported`. */
  lookups?: LookupTransport | undefined
}

interface FormValue {
  target: FormTarget
  value: JsonObject
}

interface Watch {
  target: FormTarget
  /** The value the describe reply carried, when native watches the form it described last. */
  described: FormValue | null
  seq: number
}

function useFormInvalidation(
  observe: FormValues['observe'],
  invalidate: () => void,
  subscribe: (listener: () => void) => () => void,
) {
  useEffect(() => {
    const stops = [observe(invalidate), subscribe(invalidate)]
    return () => {
      for (const stop of stops) stop()
    }
  }, [observe, invalidate, subscribe])
}

/** A form's values as edited while an invalid edit is held back, else `live`, those of the document. */
function shownValue(writer: FormWriter, target: FormTarget, live: JsonObject) {
  const edited = writer.pendingOf(target) as JsonObject | null
  return edited ? withPreviewsOf(edited, live) : live
}

function withShownValue<Form extends { value: JsonObject }>(
  writer: FormWriter,
  target: FormTarget,
  form: Form | null,
) {
  return form && { ...form, value: shownValue(writer, target, form.value) }
}

function WatchedValue({
  ydoc,
  values,
  writer,
  watch: { target, described },
}: {
  ydoc: Doc['ydoc']
  values: FormValues
  writer: FormWriter
  watch: Watch
}) {
  const [read] = useState(() => formValueReader(values))
  const invalidate = useFrameChannel(
    'inspector.value',
    () => ({
      target,
      value: shownValue(writer, target, read()),
      pending: writer.pendingOf(target) !== null,
      updateSeq: writer.updateSeq(),
    }),
    described
      ? { ...described, pending: false, updateSeq: writer.updateSeq() }
      : undefined,
  )
  useFormInvalidation(values.observe, invalidate, writer.subscribe)
  useEffect(
    () => onSettledEdits(ydoc, values.read, invalidate),
    [ydoc, values, invalidate],
  )
  return null
}

function WatchedExternal({
  doc,
  store,
  nodeId,
  observe,
  schema,
}: {
  doc: Doc
  store: Store
  nodeId: string
  observe: FormValues['observe']
  schema: NodeSchema
}) {
  const invalidate = useFrameChannel('inspector.external', () =>
    externalStatus(doc, store, nodeId, schema),
  )
  const subscribe = useCallback(
    (listener: () => void) => store.subscribe(nodeId, listener),
    [store, nodeId],
  )
  useFormInvalidation(observe, invalidate, subscribe)
  return null
}

interface WatchedFormProps {
  document: FormDocument
  writer: FormWriter
  watch: Watch
  externalDataStore: Store | undefined
}

/** The external fields of a watched node; null for the document, a node without any, and without a store. */
function watchedExternal(
  { doc }: FormDocument,
  { target }: Watch,
  store: Store | undefined,
) {
  if (!store || target.kind !== 'node') return null
  const { nodeId } = target
  const schema = externalSchema(doc, nodeId)
  return schema && { store, nodeId, schema }
}

function WatchedForm(props: WatchedFormProps) {
  const { document, writer, watch, externalDataStore } = props
  const { doc } = document
  const [values] = useState(() => formValuesOf(document, watch.target))
  const external = watchedExternal(document, watch, externalDataStore)
  return (
    <>
      <WatchedValue
        ydoc={doc.ydoc}
        values={values}
        writer={writer}
        watch={watch}
      />
      {external && (
        <WatchedExternal {...external} doc={doc} observe={values.observe} />
      )}
    </>
  )
}

function describes(described: FormValue | null, target: FormTarget) {
  return !!described && targetKey(described.target) === targetKey(target)
}

function useWatch() {
  const [watch, setWatch] = useState<Watch | null>(null)
  const lastDescribed = useRef<FormValue | null>(null)
  const seq = useRef(0)
  const watchForm = useCallback((target: FormTarget | null) => {
    const last = lastDescribed.current
    lastDescribed.current = null
    seq.current += 1
    setWatch(
      target && {
        target,
        described: describes(last, target) ? last : null,
        seq: seq.current,
      },
    )
  }, [])
  const described = useCallback((value: FormValue | null) => {
    lastDescribed.current = value
  }, [])
  return { watch, watchForm, described }
}

/**
 * Answers native's inspector messages: describes the form of a node or of the
 * document's properties in the page's language, streams the values and the
 * external fields of the watched one, validates and writes edited values,
 * drops held-back ones and loads external fields again; lookups
 * and colors as {@link useLookupAndColorHandlers}. Says `inspector.invalidated`
 * when the language changes after it described a form, which is stale then.
 */
export function InspectorBridge({
  doc,
  documentTypes,
  externalDataStore,
  lookups,
}: InspectorBridgeProps) {
  const language = useFormLanguage()
  const document = useMemo(() => ({ doc, documentTypes }), [doc, documentTypes])
  const writer = useMemo(() => createFormWriter(document), [document])
  const { watch, watchForm, described } = useWatch()
  const describing = useStaleForms(language.locale)
  useLookupAndColorHandlers(lookups)
  const handlers = useMemo<Handlers>(
    () => ({
      'inspector.describe': async ({ target }) => {
        describing(language.locale)
        const form = withShownValue(
          writer,
          target,
          await describeForm(document, target, language),
        )
        described(form && { target, value: form.value })
        const external =
          target.kind === 'node'
            ? describedExternal(doc, externalDataStore, target.nodeId)
            : undefined
        return { form, locale: language.locale, ...(external && { external }) }
      },
      'inspector.watch': ({ target }) => watchForm(target),
      'inspector.validate': ({ target, value }) => ({
        issues: validateForm(document, target, value),
      }),
      'inspector.discard': ({ target }) => {
        writer.discard(target)
        return {}
      },
      'inspector.refreshExternal': ({ nodeId, path }) =>
        refreshExternal(doc, externalDataStore, nodeId, path),
    }),
    [
      doc,
      document,
      writer,
      language,
      describing,
      described,
      watchForm,
      externalDataStore,
    ],
  )
  useBridgeHandlers(handlers)
  const edits = useMemo<Handlers>(
    () => ({
      'inspector.update': (update) => writer.update(update),
    }),
    [writer],
  )
  useEditHandlers(edits)
  return watch ? (
    <WatchedForm
      key={watch.seq}
      document={document}
      writer={writer}
      watch={watch}
      externalDataStore={externalDataStore}
    />
  ) : null
}

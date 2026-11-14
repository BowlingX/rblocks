'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type {
  ExternalDataStore,
  PageDocument,
  SchemaRegistry,
} from '@rblocks/core/cms'
import type { LookupTransport } from '@rblocks/core/cms/lookups'

import type { JsonValue, NativeMessages } from '#protocol'
import type { MessageHandlers } from '#transport'

import {
  useBridge,
  useBridgeHandlers,
  useEditHandlers,
  useFrameChannel,
} from '#bridge'

import { createColorWatch } from './colors.js'
import {
  describedExternal,
  externalSchema,
  externalStatus,
  type NodeSchema,
  refreshExternal,
} from './external-fields.js'
import { useFormLanguage, useStaleForms } from './form-language.js'
import { createLookups } from './lookups.js'
import { describeNode, nodeValueReader, validateNode } from './node-form.js'
import { createNodeWriter, type NodeWriter } from './node-writer.js'
import { onSettledEdits, withPreviewsOf } from './richtext-preview.js'

type Doc = PageDocument<SchemaRegistry>

type Store = ExternalDataStore<SchemaRegistry>

type Handlers = MessageHandlers<NativeMessages>

interface InspectorBridgeProps {
  doc: Doc
  /** Loads the external fields; without one, native's refreshes are answered `unsupported`. */
  externalDataStore?: Store | undefined
  /** Runs the lookups of lookup fields; without one, native's lookups are answered `unsupported`. */
  lookups?: LookupTransport | undefined
}

interface NodeValue {
  nodeId: string
  value: Record<string, JsonValue>
}

interface Watch {
  nodeId: string
  /** The value the describe reply carried, when native watches the node it described last. */
  described: NodeValue | null
  seq: number
}

function useNodeInvalidation(
  doc: Doc,
  nodeId: string,
  invalidate: () => void,
  subscribe: (listener: () => void) => () => void,
) {
  useEffect(() => {
    doc.tree.observeNode(nodeId, invalidate)
    const stop = subscribe(invalidate)
    return () => {
      doc.tree.unobserveNode(nodeId, invalidate)
      stop()
    }
  }, [doc, nodeId, invalidate, subscribe])
}

function WatchedValue({
  doc,
  writer,
  watch: { nodeId, described },
}: {
  doc: Doc
  writer: NodeWriter
  watch: Watch
}) {
  const [read] = useState(() => nodeValueReader(doc, nodeId))
  const invalidate = useFrameChannel(
    'inspector.value',
    () => {
      const edited = writer.pendingOf(nodeId) as NodeValue['value'] | null
      return {
        nodeId,
        value: edited ? withPreviewsOf(edited, read()) : read(),
        pending: edited !== null,
        updateSeq: writer.updateSeq(),
      }
    },
    described
      ? { ...described, pending: false, updateSeq: writer.updateSeq() }
      : undefined,
  )
  useNodeInvalidation(doc, nodeId, invalidate, writer.subscribe)
  useEffect(
    () => onSettledEdits(doc, nodeId, invalidate),
    [doc, nodeId, invalidate],
  )
  return null
}

function WatchedExternal({
  doc,
  store,
  nodeId,
  schema,
}: {
  doc: Doc
  store: Store
  nodeId: string
  schema: NodeSchema
}) {
  const invalidate = useFrameChannel('inspector.external', () =>
    externalStatus(doc, store, nodeId, schema),
  )
  const subscribe = useCallback(
    (listener: () => void) => store.subscribe(nodeId, listener),
    [store, nodeId],
  )
  useNodeInvalidation(doc, nodeId, invalidate, subscribe)
  return null
}

function WatchedNode({
  doc,
  writer,
  watch,
  externalDataStore,
}: {
  doc: Doc
  writer: NodeWriter
  watch: Watch
  externalDataStore: Store | undefined
}) {
  const schema = externalSchema(doc, watch.nodeId)
  return (
    <>
      <WatchedValue doc={doc} writer={writer} watch={watch} />
      {externalDataStore && schema && (
        <WatchedExternal
          doc={doc}
          store={externalDataStore}
          nodeId={watch.nodeId}
          schema={schema}
        />
      )}
    </>
  )
}

function useWatch(writer: NodeWriter) {
  const [watch, setWatch] = useState<Watch | null>(null)
  const lastDescribed = useRef<NodeValue | null>(null)
  const seq = useRef(0)
  const watchNode = useCallback(
    (nodeId: string | null) => {
      writer.clear()
      const last = lastDescribed.current
      lastDescribed.current = null
      seq.current += 1
      const described = last?.nodeId === nodeId ? last : null
      setWatch(nodeId === null ? null : { nodeId, described, seq: seq.current })
    },
    [writer],
  )
  const described = useCallback((value: NodeValue | null) => {
    lastDescribed.current = value
  }, [])
  return { watch, watchNode, described }
}

/**
 * Answers native's inspector messages: describes a node's form in the page's
 * language, streams the props and the external fields of the watched node,
 * validates and writes edited props, runs lookups, loads external fields
 * again and resolves color values such as `var(--brand)`. Says
 * `inspector.invalidated` when the language changes after it described a form,
 * which is stale then, and `inspector.colorsChanged` when colors it resolved
 * draw differently.
 */
export function InspectorBridge({
  doc,
  externalDataStore,
  lookups,
}: InspectorBridgeProps) {
  const language = useFormLanguage()
  const writer = useMemo(() => createNodeWriter(doc), [doc])
  const { watch, watchNode, described } = useWatch(writer)
  const describing = useStaleForms(language.locale)
  const lookup = useMemo(
    () => createLookups(lookups, doc.registry),
    [lookups, doc.registry],
  )
  const { runtime } = useBridge()
  const colors = useMemo(
    () =>
      createColorWatch((changes) =>
        runtime.emit('inspector.colorsChanged', changes),
      ),
    [runtime],
  )
  const handlers = useMemo<Handlers>(
    () => ({
      'inspector.describe': async ({ nodeId }) => {
        describing(language.locale)
        const form = await describeNode(doc, nodeId, language)
        described(form && { nodeId, value: form.value })
        const external = describedExternal(doc, externalDataStore, nodeId)
        return { form, locale: language.locale, ...(external && { external }) }
      },
      'inspector.watch': ({ nodeId }) => watchNode(nodeId),
      'inspector.validate': ({ nodeId, value }) => ({
        issues: validateNode(doc, nodeId, value),
      }),
      'inspector.lookup': (request) => lookup.search(request),
      'inspector.resolveLookup': (request) => lookup.resolve(request),
      'inspector.resolveColors': ({ values }) => ({
        colors: colors.resolve(values),
      }),
      'inspector.refreshExternal': ({ nodeId, path }) =>
        refreshExternal(doc, externalDataStore, nodeId, path),
    }),
    [
      doc,
      language,
      lookup,
      colors,
      describing,
      described,
      watchNode,
      externalDataStore,
    ],
  )
  useBridgeHandlers(handlers)
  useEffect(() => colors.watch(), [colors])
  const edits = useMemo<Handlers>(
    () => ({
      'inspector.update': (update) => writer.update(update),
    }),
    [writer],
  )
  useEditHandlers(edits)
  return watch ? (
    <WatchedNode
      key={watch.seq}
      doc={doc}
      writer={writer}
      watch={watch}
      externalDataStore={externalDataStore}
    />
  ) : null
}

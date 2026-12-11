'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { ComponentRegistry, SchemaRegistry } from '@rblocks/core/cms'

import { buildComponentListEntries } from '@rblocks/core/ui/component-list'
import { ComponentPreview } from '@rblocks/core/ui/component-preview'
import { viewportFrame } from '@rblocks/core/viewport'

import type { ComponentBatch, NativeMessages } from '#protocol'
import type { MessageHandlers } from '#transport'

import { useBridgeHandlers } from '#bridge'

import styles from './component-sheet.module.css'
import { settled } from './settle.js'

type Registry = ComponentRegistry<SchemaRegistry>

interface Drawn extends ComponentBatch {
  id: number
}

interface Waiting extends Drawn {
  answer: (reply: { late: string[] }) => void
}

/** The preview props of `type`; null where the registry lacks it or its defaults don't render. */
function entryOf(registry: Registry, type: string) {
  try {
    return buildComponentListEntries(registry, new Set([type]))[0] ?? null
  } catch {
    return null
  }
}

function Batch({
  batch,
  registry,
  onSettled,
}: {
  batch: Drawn
  registry: Registry
  onSettled: (id: number, late: string[]) => void
}) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const element = root.current
    if (!element) return
    let current = true
    const settle = async () => {
      const late = await settled(element, batch.limit)
      if (current) onSettled(batch.id, late)
    }
    void settle()
    return () => {
      current = false
    }
  }, [batch, onSettled])
  const entries = useMemo(
    () => batch.types.map((type) => [type, entryOf(registry, type)] as const),
    [batch, registry],
  )
  const { width, height } = viewportFrame(batch.viewport)
  const style = useMemo(
    () => ({
      gridTemplateColumns: `repeat(${batch.columns}, ${batch.tile.width}px)`,
      gridAutoRows: `${batch.tile.height}px`,
    }),
    [batch],
  )
  return (
    <div ref={root} className={styles['sheet']} style={style}>
      {entries.map(([type, entry]) => (
        <div key={type} data-type={type} className={styles['tile']}>
          {entry && (
            <ComponentPreview
              component={entry.component}
              data={entry.data}
              viewportWidth={width}
              viewportHeight={height}
              colorScheme={batch.colorScheme}
              className={styles['preview']}
            />
          )}
        </div>
      ))}
    </div>
  )
}

/**
 * Draws the batches of component previews native asks for, one at a time on
 * a grid from the page's origin, and answers each once it shows; native
 * photographs the page.
 */
export function ComponentSheet({ registry }: { registry: Registry }) {
  const [batch, setBatch] = useState<Drawn | null>(null)
  const waiting = useRef<Waiting | null>(null)
  const ids = useRef(0)
  const replace = useCallback((next: Waiting | null) => {
    const last = waiting.current
    waiting.current = next
    last?.answer({ late: last.types })
    setBatch(next)
  }, [])
  const handlers = useMemo<MessageHandlers<NativeMessages>>(
    () => ({
      'components.render': (request) =>
        new Promise((answer) => {
          ids.current += 1
          replace({ ...request, id: ids.current, answer })
        }),
      'components.clear': () => {
        replace(null)
        return {}
      },
    }),
    [replace],
  )
  useBridgeHandlers(handlers)
  const settle = useCallback((id: number, late: string[]) => {
    const last = waiting.current
    if (last?.id !== id) return
    waiting.current = null
    last.answer({ late })
  }, [])
  return (
    batch && (
      <Batch
        key={batch.id}
        batch={batch}
        registry={registry}
        onSettled={settle}
      />
    )
  )
}

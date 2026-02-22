import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'
import { createPageDocument, type SchemaRegistry } from '@/lib/cms/document'
import {
  createExternalDataStore,
  type ExternalResolver,
  type ResolveAction,
} from '@/lib/cms/external-data'
import { defineComponent, defineResolverInput, field } from '@/lib/schema/cms'
import { useStoreExternalData } from './component-props-form'

const weatherInput = defineResolverInput<{ temperature: number }>()({
  name: 'weather',
  input: { city: field.string() },
})

const weatherSchema = defineComponent({
  type: 'weather',
  props: field.object({
    weather: field.external(weatherInput),
  }),
})

const testRegistry = {
  weather: weatherSchema,
} satisfies SchemaRegistry

function resolveActionFrom(
  resolvers: Record<string, ExternalResolver>,
): ResolveAction {
  return async (requests) =>
    Promise.all(
      requests.map(async ({ resolver: name, inputs }) => {
        const resolver = resolvers[name]
        if (!resolver) throw new Error(`Resolver "${name}" not found`)
        const data = await resolver(inputs, {
          signal: AbortSignal.timeout(30_000),
        })
        return { data }
      }),
    )
}

function setup(resolvers: Record<string, ExternalResolver>) {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: testRegistry })
  const store = createExternalDataStore({
    doc,
    resolve: resolveActionFrom(resolvers),
  })
  return { doc, store }
}

async function flush() {
  await vi.advanceTimersByTimeAsync(10)
}

describe('useStoreExternalData', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('returns fresh data after deselect and reselect of the same node', async () => {
    const resolver = vi.fn<ExternalResolver>(async (inputs) =>
      inputs.map(() => ({ temperature: 20 })),
    )
    const { doc, store } = setup({ weather: resolver })

    const nodeId = doc.addNode('root', 'weather', {
      weather: { city: 'berlin' },
    })

    store.fetchAll([nodeId])

    const { result, rerender } = renderHook(
      ({ id }: { id: string | null }) => useStoreExternalData(store, id),
      { initialProps: { id: nodeId as string | null } },
    )

    await act(() => flush())

    expect(result.current?.weather.status).toBe('resolved')
    expect(result.current?.weather.data).toEqual({ temperature: 20 })

    rerender({ id: null })
    expect(result.current).toBeUndefined()

    rerender({ id: nodeId })
    expect(result.current?.weather.status).toBe('resolved')
    expect(result.current?.weather.data).toEqual({ temperature: 20 })
  })
})

import { StrictMode } from 'react'

import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'

import {
  type PropsOf,
  defineComponent,
  defineResolverInput,
  field,
} from '#schema'

import { type SchemaRegistry, createPageDocument } from '../document.js'
import {
  type ResolveAction,
  createExternalDataStore,
} from '../external-data/index.js'
import { type ComponentRegistry, PageRenderer } from './index.js'

interface WeatherData {
  temperature: number
  condition: string
}

const weatherInput = defineResolverInput<WeatherData>()({
  name: 'weather',
  input: field.object({ city: field.string({ label: 'City' }) }),
})

const textSchema = defineComponent({
  type: 'text',
  props: field.object({
    content: field.string(),
  }),
  defaultValues: () => ({ content: '' }),
})

const weatherSchema = defineComponent({
  type: 'weather',
  props: field.object({
    data: field.external(weatherInput),
  }),
})

const containerSchema = defineComponent({
  type: 'container',
  props: field.object({
    label: field.string(),
  }),
  defaultValues: () => ({ label: '' }),
  slots: {
    children: { label: 'Children' },
  },
})

const testRegistry = {
  text: textSchema,
  weather: weatherSchema,
  container: containerSchema,
} satisfies SchemaRegistry

function TextComponent({ content }: PropsOf<typeof textSchema>) {
  return <p data-testid="text">{content}</p>
}

function WeatherComponent({ data }: PropsOf<typeof weatherSchema>) {
  return (
    <div data-testid="weather">
      <span data-testid="weather-status">{data.status}</span>
      {data.status === 'resolved' && (
        <span data-testid="weather-temp">{data.data?.temperature}</span>
      )}
      {data.status === 'error' && (
        <span data-testid="weather-error">{String(data.error)}</span>
      )}
    </div>
  )
}

function ContainerComponent({ label, slots }: PropsOf<typeof containerSchema>) {
  return (
    <div data-testid="container">
      <span data-testid="container-label">{label}</span>
      {slots.children}
    </div>
  )
}

const componentRegistry: ComponentRegistry<typeof testRegistry> = {
  text: { schema: textSchema, component: TextComponent },
  weather: { schema: weatherSchema, component: WeatherComponent },
  container: { schema: containerSchema, component: ContainerComponent },
}

function createResolveAction(spy?: ReturnType<typeof vi.fn>): ResolveAction {
  const action: ResolveAction = async (requests) =>
    Promise.all(
      requests.map(async ({ resolver: name, inputs }) => {
        if (name === 'weather') {
          const data = inputs.map((input) => {
            const { city } = input as { city: string }
            return { temperature: 22, condition: `sunny in ${city}` }
          })
          return { data }
        }
        throw new Error(`Unknown resolver: ${name}`)
      }),
    )
  if (spy) {
    spy.mockImplementation(action)
    return spy as ResolveAction
  }
  return action
}

function createDoc() {
  const ydoc = new Y.Doc()
  return createPageDocument({ ydoc, registry: testRegistry })
}

function createLazySymbolSetup() {
  const sourceDoc = createDoc()
  sourceDoc.addNode('root', 'text', { content: 'Page text' })
  const weatherId = sourceDoc.addNode('root', 'weather', {
    data: { city: 'Berlin' },
  })
  const { symbolId } = sourceDoc.createSymbolFromNode(weatherId)

  const symbolState = Y.encodeStateAsUpdate(sourceDoc.getSymbolDoc(symbolId)!)

  const clientYdoc = new Y.Doc()
  Y.applyUpdate(clientYdoc, Y.encodeStateAsUpdate(sourceDoc.ydoc))
  const clientDoc = createPageDocument({
    ydoc: clientYdoc,
    registry: testRegistry,
  })

  function loadSymbol() {
    const clientSymbolYdoc = clientDoc.getSymbolDoc(symbolId)!
    Y.applyUpdate(clientSymbolYdoc, symbolState)
  }

  return { clientDoc, symbolId, loadSymbol }
}

const STORE_OPTIONS = { debounceMs: 0 } as const

async function flush() {
  await vi.advanceTimersByTimeAsync(10)
}

describe('ExternalDataStore with symbol subdocuments', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('should resolve external data in a symbol PageDocument', async () => {
    const doc = createDoc()

    const weatherId = doc.addNode('root', 'weather', {
      data: { city: 'Berlin' },
    })
    const { symbolId } = doc.createSymbolFromNode(weatherId)

    const symbolYdoc = doc.getSymbolDoc(symbolId)!
    const symbolDoc = createPageDocument({
      ydoc: symbolYdoc,
      registry: testRegistry,
    })

    const contentNodeId = symbolDoc.getChildren('root')[0]!
    expect(symbolDoc.getNodeType(contentNodeId)).toBe('weather')

    const store = createExternalDataStore({
      doc: symbolDoc,
      resolve: createResolveAction(),
      ...STORE_OPTIONS,
    })
    store.fetchAll()

    await flush()

    const nodeData = store.getNodeExternalData(contentNodeId)
    expect(nodeData?.['data']?.status).toBe('resolved')

    store.dispose()
  })
})

describe('PageRenderer with lazy-loaded symbol subdocuments', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('should resolve external data after subdoc loads, with exactly one resolver call', async () => {
    const { clientDoc, loadSymbol } = createLazySymbolSetup()
    const resolveSpy = vi.fn<ResolveAction>()
    const resolve = createResolveAction(resolveSpy)

    const store = createExternalDataStore({
      doc: clientDoc,
      resolve,
      ...STORE_OPTIONS,
    })

    render(
      <PageRenderer
        doc={clientDoc}
        registry={componentRegistry}
        externalDataStore={store}
      />,
    )

    expect(screen.queryByTestId('weather')).toBeNull()

    loadSymbol()
    await flush()

    expect(screen.getByTestId('weather-status').textContent).toBe('resolved')
    expect(screen.getByTestId('weather-temp').textContent).toBe('22')
    expect(resolveSpy).toHaveBeenCalledTimes(1)

    store.dispose()
  })

  it('should resolve with exactly one resolver call in StrictMode', async () => {
    const { clientDoc, loadSymbol } = createLazySymbolSetup()
    const resolveSpy = vi.fn<ResolveAction>()
    const resolve = createResolveAction(resolveSpy)

    const store = createExternalDataStore({
      doc: clientDoc,
      resolve,
      ...STORE_OPTIONS,
    })

    render(
      <StrictMode>
        <PageRenderer
          doc={clientDoc}
          registry={componentRegistry}
          externalDataStore={store}
        />
      </StrictMode>,
    )

    loadSymbol()
    await flush()

    expect(screen.getByTestId('weather-status').textContent).toBe('resolved')
    expect(resolveSpy).toHaveBeenCalledTimes(1)

    store.dispose()
  })
})

describe('PageRenderer with symbols and external data', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })

  it('should render a symbol ref with its content', () => {
    const doc = createDoc()

    doc.addNode('root', 'text', { content: 'Page text' })
    const weatherId = doc.addNode('root', 'weather', {
      data: { city: 'Berlin' },
    })
    doc.createSymbolFromNode(weatherId)

    render(<PageRenderer doc={doc} registry={componentRegistry} />)

    expect(screen.getByText('Page text')).toBeTruthy()
    expect(screen.getByTestId('weather')).toBeTruthy()
  })

  it('should render weather component with external data directly (no symbol)', async () => {
    const doc = createDoc()
    doc.addNode('root', 'weather', { data: { city: 'Berlin' } })

    const store = createExternalDataStore({
      doc,
      resolve: createResolveAction(),
      ...STORE_OPTIONS,
    })

    render(
      <PageRenderer
        doc={doc}
        registry={componentRegistry}
        externalDataStore={store}
      />,
    )

    await flush()

    expect(screen.getByTestId('weather-status').textContent).toBe('resolved')

    store.dispose()
  })

  it('should resolve external data inside a symbol ref', async () => {
    const doc = createDoc()

    doc.addNode('root', 'text', { content: 'Page text' })
    const weatherId = doc.addNode('root', 'weather', {
      data: { city: 'Berlin' },
    })
    doc.createSymbolFromNode(weatherId)

    const store = createExternalDataStore({
      doc,
      resolve: createResolveAction(),
      ...STORE_OPTIONS,
    })

    render(
      <PageRenderer
        doc={doc}
        registry={componentRegistry}
        externalDataStore={store}
      />,
    )

    await flush()

    expect(screen.getByTestId('weather-status').textContent).toBe('resolved')
    expect(screen.getByTestId('weather-temp').textContent).toBe('22')

    store.dispose()
  })

  it('should resolve external data in a symbol containing nested components', async () => {
    const doc = createDoc()

    const containerId = doc.addNode('root', 'container', { label: 'Outer' })
    doc.addNode(`${containerId}:children`, 'weather', {
      data: { city: 'Paris' },
    })

    doc.createSymbolFromNode(containerId)

    const store = createExternalDataStore({
      doc,
      resolve: createResolveAction(),
      ...STORE_OPTIONS,
    })

    render(
      <PageRenderer
        doc={doc}
        registry={componentRegistry}
        externalDataStore={store}
      />,
    )

    await flush()

    expect(screen.getByTestId('container-label').textContent).toBe('Outer')
    expect(screen.getByTestId('weather-status').textContent).toBe('resolved')
    expect(screen.getByTestId('weather-temp').textContent).toBe('22')

    store.dispose()
  })

  it('should resolve external data across multiple symbol refs to the same symbol', async () => {
    const doc = createDoc()

    const weatherId = doc.addNode('root', 'weather', {
      data: { city: 'Berlin' },
    })
    const { symbolId } = doc.createSymbolFromNode(weatherId)
    doc.addSymbolRef('root', symbolId)

    const resolveSpy = vi.fn<ResolveAction>()
    const resolve = createResolveAction(resolveSpy)
    const store = createExternalDataStore({ doc, resolve, ...STORE_OPTIONS })

    render(
      <PageRenderer
        doc={doc}
        registry={componentRegistry}
        externalDataStore={store}
      />,
    )

    await flush()

    const temps = screen.getAllByTestId('weather-temp')
    expect(temps).toHaveLength(2)
    expect(temps[0]!.textContent).toBe('22')
    expect(temps[1]!.textContent).toBe('22')

    store.dispose()
  })

  it('stops rendering a symbol-reference cycle instead of recursing infinitely', () => {
    const symbolA = crypto.randomUUID()
    const symbolB = crypto.randomUUID()

    const aSource = new Y.Doc({ guid: symbolA })
    const aPage = createPageDocument({ ydoc: aSource, registry: testRegistry })
    const aContainer = aPage.addNode('root', 'container', { label: 'A' })
    aPage.addSymbolRef(`${aContainer}:children`, symbolB)
    const aOwnState = Y.encodeStateAsUpdate(aSource)

    const bSource = new Y.Doc({ guid: symbolB })
    const bPage = createPageDocument({ ydoc: bSource, registry: testRegistry })
    const bContainer = bPage.addNode('root', 'container', { label: 'B' })
    bPage.addSymbolRef(`${bContainer}:children`, symbolA)
    const bOwnState = Y.encodeStateAsUpdate(bSource)

    const root = createDoc()
    root.addSymbolRef('root', symbolA)
    Y.applyUpdate(root.getSymbolDoc(symbolA)!, aOwnState)
    const aInRoot = root.getSymbolPageDoc(symbolA)!
    Y.applyUpdate(aInRoot.getSymbolDoc(symbolB)!, bOwnState)

    render(<PageRenderer doc={root} registry={componentRegistry} />)

    const labels = screen
      .getAllByTestId('container-label')
      .map((el) => el.textContent)
    expect(labels).toEqual(['A', 'B', 'A', 'B'])
  })

  it('renders every duplicate ref to the same symbol inside an embedded symbol', () => {
    const tSource = new Y.Doc({ guid: 'sym-t' })
    const tDoc = createPageDocument({
      ydoc: tSource,
      registry: testRegistry,
      documentId: 'sym-t',
    })
    tDoc.addNode('root', 'text', { content: 'TEASER' })
    const tState = Y.encodeStateAsUpdate(tSource)

    const aSource = new Y.Doc({ guid: 'sym-a' })
    const aDoc = createPageDocument({
      ydoc: aSource,
      registry: testRegistry,
      documentId: 'sym-a',
    })
    aDoc.addSymbolRef('root', 'sym-t')
    aDoc.addSymbolRef('root', 'sym-t')
    const aState = Y.encodeStateAsUpdate(aSource)

    const d = createPageDocument({
      ydoc: new Y.Doc(),
      registry: testRegistry,
      documentId: 'doc-d',
    })
    d.addSymbolRef('root', 'sym-a')
    Y.applyUpdate(d.getSymbolDoc('sym-a')!, aState)
    Y.applyUpdate(d.getSymbolDoc('sym-t')!, tState)

    render(<PageRenderer doc={d} registry={componentRegistry} />)

    expect(screen.getAllByText('TEASER')).toHaveLength(2)
  })

  it('renders a ref duplicated inside an embedded symbol', () => {
    const tSource = new Y.Doc({ guid: 'sym-t2' })
    const tDoc = createPageDocument({
      ydoc: tSource,
      registry: testRegistry,
      documentId: 'sym-t2',
    })
    tDoc.addNode('root', 'text', { content: 'DUP' })
    const tState = Y.encodeStateAsUpdate(tSource)

    const aSource = new Y.Doc({ guid: 'sym-a2' })
    const aDoc = createPageDocument({
      ydoc: aSource,
      registry: testRegistry,
      documentId: 'sym-a2',
    })
    const refId = aDoc.addSymbolRef('root', 'sym-t2')
    const aState = Y.encodeStateAsUpdate(aSource)

    const d = createPageDocument({
      ydoc: new Y.Doc(),
      registry: testRegistry,
      documentId: 'doc-d2',
    })
    d.addSymbolRef('root', 'sym-a2')
    Y.applyUpdate(d.getSymbolDoc('sym-a2')!, aState)
    Y.applyUpdate(d.getSymbolDoc('sym-t2')!, tState)

    d.getSymbolPageDoc('sym-a2')!.duplicateNode(refId)

    render(<PageRenderer doc={d} registry={componentRegistry} />)

    expect(screen.getAllByText('DUP')).toHaveLength(2)
  })

  it('renders a symbol cycle bounded to one repeat without infinite recursion', () => {
    const bSource = new Y.Doc({ guid: 'sym-b' })
    const bDoc = createPageDocument({
      ydoc: bSource,
      registry: testRegistry,
      documentId: 'sym-b',
    })
    bDoc.addNode('root', 'text', { content: 'B-content' })
    bDoc.addSymbolRef('root', 'sym-a')
    const bState = Y.encodeStateAsUpdate(bSource)

    const a = createPageDocument({
      ydoc: new Y.Doc(),
      registry: testRegistry,
      documentId: 'sym-a',
    })
    a.addNode('root', 'text', { content: 'A-content' })
    a.addSymbolRef('root', 'sym-b')
    Y.applyUpdate(a.getSymbolDoc('sym-b')!, bState)

    render(<PageRenderer doc={a} registry={componentRegistry} />)

    expect(screen.getAllByText('A-content')).toHaveLength(2)
    expect(screen.getAllByText('B-content')).toHaveLength(2)
  })

  it('should propagate resolver errors inside a symbol', async () => {
    const doc = createDoc()

    const weatherId = doc.addNode('root', 'weather', {
      data: { city: 'Berlin' },
    })
    doc.createSymbolFromNode(weatherId)

    const failingResolve: ResolveAction = async () => [
      { error: 'service unavailable' },
    ]

    const store = createExternalDataStore({
      doc,
      resolve: failingResolve,
      ...STORE_OPTIONS,
    })

    render(
      <PageRenderer
        doc={doc}
        registry={componentRegistry}
        externalDataStore={store}
      />,
    )

    await flush()

    expect(screen.getByTestId('weather-status').textContent).toBe('error')
    expect(screen.getByTestId('weather-error').textContent).toBe(
      'service unavailable',
    )

    store.dispose()
  })
})

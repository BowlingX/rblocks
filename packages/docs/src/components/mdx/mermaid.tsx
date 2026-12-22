'use client'

import {
  type RefCallback,
  Suspense,
  use,
  useCallback,
  useId,
  useMemo,
  useState,
} from 'react'

import type { RenderResult } from 'mermaid'

import { ZoomIn, ZoomOut } from 'lucide-react'
import { useTheme } from 'next-themes'
import { browser } from 'react-dom'

export function Mermaid({ chart }: { chart: string }) {
  return (
    <Suspense fallback={null}>
      <MermaidContent chart={chart} />
    </Suspense>
  )
}

const cache = new Map<string, Promise<unknown>>()

function cachePromise<T>(key: string, setPromise: () => Promise<T>) {
  const cached = cache.get(key)
  if (cached) return cached as Promise<T>

  const promise = setPromise()
  cache.set(key, promise)
  return promise
}

async function loadMermaid() {
  const [{ default: mermaid }, { htmlLabels }] = await Promise.all([
    import('mermaid'),
    import('@mermaid-js/plugin-html-labels'),
  ])
  await mermaid.registerPlugins([htmlLabels])
  return mermaid
}

function useDiagram(chart: string) {
  use(browser())
  const id = useId()
  const { resolvedTheme } = useTheme()
  const mermaid = use(cachePromise('mermaid', loadMermaid))

  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'loose',
    fontFamily: 'inherit',
    theme: resolvedTheme === 'dark' ? 'dark' : 'default',
  })

  return use(
    cachePromise(`${chart}-${resolvedTheme}`, () => {
      return mermaid.render(id, chart.replaceAll('\\n', '\n'))
    }),
  )
}

/** The width the diagram needs, while its container is narrower than that. */
function useFullWidth(diagram: RenderResult) {
  const [fullWidth, setFullWidth] = useState<number>()
  const containerRef = useCallback<RefCallback<HTMLDivElement>>(
    (container) => {
      if (!container) return
      diagram.bindFunctions?.(container)
      const width = container.querySelector('svg')?.viewBox.baseVal.width
      if (!width) return

      const observer = new ResizeObserver(([entry]) => {
        if (entry)
          setFullWidth(entry.contentRect.width < width ? width : undefined)
      })
      observer.observe(container)
      return () => observer.disconnect()
    },
    [diagram],
  )
  return { containerRef, fullWidth }
}

interface EnlargeButtonProps {
  expanded: boolean
  onClick: () => void
}

function EnlargeButton({ expanded, onClick }: EnlargeButtonProps) {
  return (
    <button
      type="button"
      className="ms-auto mb-2 flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-sm text-fd-muted-foreground hover:bg-fd-accent hover:text-fd-accent-foreground"
      onClick={onClick}
    >
      {expanded ? <ZoomOut size={16} /> : <ZoomIn size={16} />}
      {expanded ? 'Fit to width' : 'Enlarge diagram'}
    </button>
  )
}

const enlargedRegion = {
  role: 'region',
  'aria-label': 'Enlarged diagram',
  tabIndex: 0,
} as const

function MermaidContent({ chart }: { chart: string }) {
  const diagram = useDiagram(chart)
  const { containerRef, fullWidth } = useFullWidth(diagram)
  const [enlarged, setEnlarged] = useState(false)
  const toggleSize = useCallback(() => setEnlarged((value) => !value), [])
  const svgHtml = useMemo(() => ({ __html: diagram.svg }), [diagram])
  const width = enlarged ? fullWidth : undefined
  const size = useMemo(() => ({ width }), [width])
  const expanded = width !== undefined

  return (
    <div className="not-prose mt-6">
      {fullWidth !== undefined && (
        <EnlargeButton expanded={expanded} onClick={toggleSize} />
      )}
      <div
        ref={containerRef}
        className="overflow-x-auto"
        {...(expanded ? enlargedRegion : undefined)}
      >
        <div
          className="[&>svg]:mx-auto"
          style={size}
          dangerouslySetInnerHTML={svgHtml}
        />
      </div>
    </div>
  )
}

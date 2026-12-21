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

function MermaidContent({ chart }: { chart: string }) {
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

  const diagram = use(
    cachePromise(`${chart}-${resolvedTheme}`, () => {
      return mermaid.render(id, chart.replaceAll('\\n', '\n'))
    }),
  )

  const [fullWidth, setFullWidth] = useState<number>()
  const [enlarged, setEnlarged] = useState(false)
  const toggleSize = useCallback(() => setEnlarged((value) => !value), [])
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
  const svgHtml = useMemo(() => ({ __html: diagram.svg }), [diagram])
  const expanded = enlarged && fullWidth !== undefined
  const size = useMemo(
    () => (expanded ? { width: fullWidth } : undefined),
    [expanded, fullWidth],
  )

  return (
    <div className="not-prose mt-6">
      {fullWidth !== undefined && (
        <button
          type="button"
          className="ms-auto mb-2 flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-sm text-fd-muted-foreground hover:bg-fd-accent hover:text-fd-accent-foreground"
          onClick={toggleSize}
        >
          {expanded ? <ZoomOut size={16} /> : <ZoomIn size={16} />}
          {expanded ? 'Fit to width' : 'Enlarge diagram'}
        </button>
      )}
      <div
        ref={containerRef}
        className="overflow-x-auto"
        role={expanded ? 'region' : undefined}
        aria-label={expanded ? 'Enlarged diagram' : undefined}
        tabIndex={expanded ? 0 : undefined}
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

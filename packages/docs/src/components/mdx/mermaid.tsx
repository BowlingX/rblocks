'use client'

import {
  type RefCallback,
  Suspense,
  use,
  useCallback,
  useId,
  useMemo,
} from 'react'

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

function loadMermaid() {
  // FIXME: `block` does not work without a workaround
  // see https://github.com/mermaid-js/mermaid/issues/5530
  ;(HTMLElement.prototype as unknown as { toJSON: () => string }).toJSON = () =>
    ''
  return import('mermaid')
}

function MermaidContent({ chart }: { chart: string }) {
  use(browser())
  const id = useId()
  const { resolvedTheme } = useTheme()
  const { default: mermaid } = use(cachePromise('mermaid', loadMermaid))

  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'loose',
    fontFamily: 'inherit',
    themeCSS: 'margin: 1.5rem auto 0;',
    theme: resolvedTheme === 'dark' ? 'dark' : 'default',
  })

  const { svg, bindFunctions } = use(
    cachePromise(`${chart}-${resolvedTheme}`, () => {
      return mermaid.render(id, chart.replaceAll('\\n', '\n'))
    }),
  )

  const containerRef = useCallback<RefCallback<HTMLDivElement>>(
    (container) => {
      if (container) bindFunctions?.(container)
    },
    [bindFunctions],
  )
  const svgHtml = useMemo(() => ({ __html: svg }), [svg])

  return <div ref={containerRef} dangerouslySetInnerHTML={svgHtml} />
}

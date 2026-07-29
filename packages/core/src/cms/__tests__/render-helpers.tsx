import React, { type ReactNode, cloneElement, isValidElement } from 'react'

import { render } from '@testing-library/react'

// Resolves the RSC tree before rendering. When unwrapping a function
// component, its `key` lives on the wrapper (not props) — reapply it to the
// resolved output so React's list-key warnings don't fire.
export async function resolveAsyncTree(node: ReactNode): Promise<ReactNode> {
  if (!isValidElement(node)) {
    if (Array.isArray(node)) return Promise.all(node.map(resolveAsyncTree))
    return node
  }
  const { type, props, key } = node
  if (typeof type === 'function') {
    const result = (type as (p: unknown) => unknown)(props)
    const resolved = (await resolveAsyncTree(
      (result instanceof Promise ? await result : result) as ReactNode,
    )) as ReactNode
    if (key != null && isValidElement(resolved)) {
      return cloneElement(resolved, { key })
    }
    return resolved
  }
  const p = props as Record<string, unknown>
  if (p['children'] === undefined) return node
  const resolved = await resolveAsyncTree(p['children'] as ReactNode)
  return { ...node, props: { ...p, children: resolved } } as typeof node
}

export async function renderAsync(element: ReactNode) {
  return render((await resolveAsyncTree(element)) as React.JSX.Element)
}

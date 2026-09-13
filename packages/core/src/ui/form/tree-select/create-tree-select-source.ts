'use client'

import { type ReactNode, createContext, createElement, use } from 'react'

import type { TreeDataSource, TreeNode } from '#ui/tree'

export interface TreeSelectSource<TNode extends TreeNode> {
  source: TreeDataSource<TNode>
  getNodeLabel: (node: TNode) => string
}

/** Typed context that hands a tree to a `TreeSelect` form control rendered deep inside a form. */
export function createTreeSelectSource<TNode extends TreeNode>(name: string) {
  const Context = createContext<TreeSelectSource<TNode> | null>(null)

  function Provider({
    value,
    children,
  }: {
    value: TreeSelectSource<TNode>
    children: ReactNode
  }) {
    return createElement(Context, { value }, children)
  }

  function useSource() {
    const ctx = use(Context)
    if (!ctx) {
      throw new Error(`${name} control must be rendered within its provider`)
    }
    return ctx
  }

  return { Provider, useSource }
}

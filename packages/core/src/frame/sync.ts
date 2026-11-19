import { type RefObject, useEffect, useState } from 'react'

import { whenSrcdocCommitted } from './srcdoc.js'
import { whenStylesReady } from './styles-ready.js'

function nodeReplica(
  source: HTMLElement,
  target: HTMLElement,
  selector: string,
) {
  const nodeMap = new Map<Node, Element>()
  const replicates = (element: Element) =>
    source.contains(element) && element.matches(selector)
  const importNode = (element: Element) => {
    const copy = target.ownerDocument.importNode(element, true)
    nodeMap.set(element, copy)
    return copy
  }
  const add = (element: Element) => target.append(importNode(element))
  const remove = (node: Node) => {
    nodeMap.get(node)?.remove()
    nodeMap.delete(node)
  }
  return {
    add,
    remove,
    replicatedOf(node: Node) {
      const element = node instanceof Element ? node : node.parentElement
      return element && replicates(element) ? element : null
    },
    syncAttribute(element: Element, name: string) {
      const copy = nodeMap.get(element)
      const value = element.getAttribute(name)
      if (!replicates(element)) remove(element)
      else if (!copy) add(element)
      else if (value === null) copy.removeAttribute(name)
      else copy.setAttribute(name, value)
    },
    reimport(element: Element) {
      nodeMap.get(element)?.replaceWith(importNode(element))
    },
    copyAll() {
      target.querySelectorAll(selector).forEach((el) => void el.remove())
      const fragment = target.ownerDocument.createDocumentFragment()
      source.querySelectorAll(selector).forEach((el) => {
        fragment.append(importNode(el))
      })
      target.append(fragment)
    },
  }
}

function replicateMutations(
  replica: ReturnType<typeof nodeReplica>,
  selector: string,
) {
  return (records: MutationRecord[]) => {
    const imported = new Set<Node>()
    const rewritten = new Set<Element>()
    for (const record of records) {
      record.removedNodes.forEach(replica.remove)
      record.addedNodes.forEach((node) => {
        if (node instanceof Element && node.matches(selector)) {
          replica.add(node)
          imported.add(node)
        }
      })
      if (record.attributeName) {
        replica.syncAttribute(record.target as Element, record.attributeName)
        continue
      }
      const element = replica.replicatedOf(record.target)
      if (element) rewritten.add(element)
    }
    rewritten.forEach((element) => {
      if (!imported.has(element)) replica.reimport(element)
    })
  }
}

/** Copies the source's nodes matching the selector into the target and keeps them in step; undefined when either element is missing. */
export const syncNodes = ({
  replicateNodesSelector,
  targetSelector,
  sourceSelector,
}: {
  replicateNodesSelector: string
  sourceSelector: () => HTMLElement | null | undefined
  targetSelector: () => HTMLElement | null | undefined
}) => {
  const target = targetSelector()
  const source = sourceSelector()
  if (!target || !source) return
  const replica = nodeReplica(source, target, replicateNodesSelector)
  replica.copyAll()
  const observer = new MutationObserver(
    replicateMutations(replica, replicateNodesSelector),
  )
  observer.observe(source, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
  })
  return observer
}

/**
 * Use to sync specific nodes between a given iFrame and the current window.
 * Only works within the same origin.
 * Returns whether the initially synced stylesheets have finished loading.
 */
export const useSyncWindowHeadNodes = (
  frameRef: RefObject<HTMLIFrameElement | null>,
  replicateNodesSelector: string,
) => {
  const [stylesReady, setStylesReady] = useState(false)

  useEffect(() => {
    const iframe = frameRef?.current
    if (!iframe) return

    let observer: MutationObserver | undefined
    let generation = 0
    const controller = new AbortController()

    const setupSync = () => {
      observer?.disconnect()

      const frameDocument = iframe.contentWindow?.document
      if (!frameDocument?.head) return

      observer = syncNodes({
        replicateNodesSelector,
        sourceSelector: () => document.querySelectorAll('head')?.[0],
        targetSelector: () => frameDocument.head,
      })

      const current = ++generation
      setStylesReady(false)
      const markReadyWhenStylesLoad = async () => {
        await whenStylesReady(frameDocument, controller.signal)
        if (!controller.signal.aborted && current === generation) {
          setStylesReady(true)
        }
      }
      void markReadyWhenStylesLoad()
    }

    whenSrcdocCommitted(iframe, setupSync, controller.signal)

    return () => {
      controller.abort()
      observer?.disconnect()
    }
  }, [frameRef, replicateNodesSelector])

  return stylesReady
}

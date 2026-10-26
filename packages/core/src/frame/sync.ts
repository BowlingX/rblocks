import { type RefObject, useEffect, useState } from 'react'

import { whenSrcdocCommitted } from './srcdoc.js'
import { whenStylesReady } from './styles-ready.js'

export const syncNodes = ({
  replicateNodesSelector,
  targetSelector,
  sourceSelector,
}: {
  replicateNodesSelector: string
  sourceSelector: () => HTMLElement | null | undefined
  targetSelector: () => HTMLElement | null | undefined
}) => {
  const nodeMap = new Map<Node, Element>()
  const targetElement = targetSelector()
  const sourceElement = sourceSelector()
  if (!targetElement || !sourceElement) {
    return
  }

  const ownerDocument = targetElement.ownerDocument
  if (!ownerDocument) {
    return
  }

  const replicates = (element: Element) =>
    sourceElement.contains(element) && element.matches(replicateNodesSelector)

  const replicatedOf = (node: Node) => {
    const element = node instanceof Element ? node : node.parentElement
    return element && replicates(element) ? element : null
  }

  const add = (element: Element) => {
    const targetNode = ownerDocument.importNode(element, true)
    targetElement.append(targetNode)
    nodeMap.set(element, targetNode)
  }

  const remove = (node: Node) => {
    nodeMap.get(node)?.remove()
    nodeMap.delete(node)
  }

  const syncAttribute = (element: Element, name: string) => {
    const foreignNode = nodeMap.get(element)
    const value = element.getAttribute(name)
    if (!replicates(element)) remove(element)
    else if (!foreignNode) add(element)
    else if (value === null) foreignNode.removeAttribute(name)
    else foreignNode.setAttribute(name, value)
  }

  const reimport = (element: Element) => {
    const foreignNode = nodeMap.get(element)
    if (!foreignNode) return
    const targetNode = ownerDocument.importNode(element, true)
    foreignNode.replaceWith(targetNode)
    nodeMap.set(element, targetNode)
  }

  const observer = new MutationObserver((records) => {
    const imported = new Set<Node>()
    const rewritten = new Set<Element>()
    records.forEach((rec) => {
      rec.removedNodes.forEach(remove)
      rec.addedNodes.forEach((node) => {
        if (node instanceof Element && node.matches(replicateNodesSelector)) {
          add(node)
          imported.add(node)
        }
      })
      if (rec.attributeName) {
        syncAttribute(rec.target as Element, rec.attributeName)
        return
      }
      const element = replicatedOf(rec.target)
      if (element) rewritten.add(element)
    })

    rewritten.forEach((element) => {
      if (!imported.has(element)) reimport(element)
    })
  })

  const styles = sourceElement.querySelectorAll(replicateNodesSelector)
  const fragment = ownerDocument.createDocumentFragment()
  targetElement
    .querySelectorAll(replicateNodesSelector)
    .forEach((el) => void el.remove())
  styles.forEach((el) => {
    const foreignNode = ownerDocument.importNode(el, true)
    nodeMap.set(el, foreignNode)
    fragment.append(foreignNode)
  })
  targetElement.append(fragment)

  observer.observe(sourceElement, {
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

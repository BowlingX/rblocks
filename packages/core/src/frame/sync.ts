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

  const observer = new MutationObserver((nodeList) => {
    nodeList.forEach((rec) => {
      rec.removedNodes.forEach((node) => {
        const foreignNode = nodeMap.get(node)
        if (foreignNode) {
          foreignNode.remove()
          nodeMap.delete(node)
        }
      })
      rec.addedNodes.forEach((node) => {
        if (node instanceof Element && node.matches(replicateNodesSelector)) {
          const targetNode = ownerDocument.importNode(node, true)
          targetElement.append(targetNode)
          nodeMap.set(node, targetNode)
        }
      })

      // in case the content of e.g. a `styles` element changes
      if (
        rec.target instanceof Element &&
        rec.target.matches(replicateNodesSelector)
      ) {
        const foreignNode = nodeMap.get(rec.target)
        if (foreignNode) {
          const targetNode = ownerDocument.importNode(rec.target, true)
          foreignNode.parentNode?.replaceChild(targetNode, foreignNode)
          nodeMap.set(rec.target, targetNode)
        }
      }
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
      // Disconnect previous observer if any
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

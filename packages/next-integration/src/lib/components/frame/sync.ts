import { type RefObject, useEffect } from 'react';

export const syncNodes = ({
  replicateNodesSelector,
  targetSelector,
  sourceSelector,
}: {
  replicateNodesSelector: string;
  sourceSelector: () => HTMLElement | null | undefined;
  targetSelector: () => HTMLElement | null | undefined;
}) => {
  const nodeMap = new Map<Node, Node>();
  const targetElement = targetSelector();
  const sourceElement = sourceSelector();
  if (!targetElement || !sourceElement) {
    return;
  }

  const ownerDocument = targetElement.ownerDocument;
  if (!ownerDocument) {
    return;
  }

  const observer = new MutationObserver((nodeList) => {
    nodeList.forEach((rec) => {
      rec.removedNodes.forEach((node) => {
        const foreignNode = nodeMap.get(node);
        if (foreignNode) {
          targetElement.removeChild(foreignNode);
          nodeMap.delete(node);
        }
      });
      rec.addedNodes.forEach((node) => {
        if (node instanceof Element && node.matches(replicateNodesSelector)) {
          const targetNode = ownerDocument.importNode(node, true);
          targetElement.appendChild(targetNode);
          nodeMap.set(node, targetNode);
        }
      });

      // in case the content of e.g. a `styles` element changes
      if (
        rec.target instanceof Element &&
        rec.target.matches(replicateNodesSelector)
      ) {
        const foreignNode = nodeMap.get(rec.target);
        if (foreignNode) {
          const targetNode = ownerDocument.importNode(rec.target, true);
          foreignNode.parentNode?.replaceChild(targetNode, foreignNode);
          nodeMap.set(rec.target, targetNode);
        }
      }
    });
  });

  const styles = sourceElement.querySelectorAll(replicateNodesSelector);
  const fragment = ownerDocument.createDocumentFragment();
  targetElement
    .querySelectorAll(replicateNodesSelector)
    .forEach((el) => void el.remove());
  styles.forEach((el) => {
    const foreignNode = ownerDocument.importNode(el, true);
    nodeMap.set(el, foreignNode);
    fragment.appendChild(foreignNode);
  });
  targetElement.appendChild(fragment);

  observer.observe(sourceElement, {
    subtree: true,
    childList: true,
  });

  return observer;
};

/**
 * Use to sync specific nodes between a given iFrame and the current window.
 * Only works within the same origin.
 */
export const useSyncWindowHeadNodes = (
  frameRef: RefObject<HTMLIFrameElement | null>,
  replicateNodesSelector: string,
) => {
  useEffect(() => {
    const iframe = frameRef?.current;
    if (!iframe) return;

    let observer: MutationObserver | undefined;

    const setupSync = () => {
      // Disconnect previous observer if any
      observer?.disconnect();

      const frameDocument = iframe.contentWindow?.document;
      if (frameDocument?.head) {
        observer = syncNodes({
          replicateNodesSelector,
          sourceSelector: () => document.getElementsByTagName('head')?.[0],
          targetSelector: () => frameDocument.head,
        });
      }
    };

    // Initial setup
    setupSync();

    // Re-sync when iframe loads (e.g., when srcDoc triggers a reload)
    iframe.addEventListener('load', setupSync);

    return () => {
      iframe.removeEventListener('load', setupSync);
      observer?.disconnect();
    };
  }, [frameRef, replicateNodesSelector]);
};

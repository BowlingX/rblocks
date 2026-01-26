'use client';

import type React from 'react';
import { forwardRef, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import styles from './iframe.module.css';
import { useSyncWindowHeadNodes } from './sync';

const mergeRefs = <T,>(...refs: React.ForwardedRef<T>[]) => {
  return (node: T) => {
    for (const ref of refs) {
      if (typeof ref === 'function') {
        ref(node);
      } else if (ref) {
        ref.current = node;
      }
    }
  };
};

interface IFrameProps
  extends React.PropsWithChildren<React.HTMLAttributes<HTMLIFrameElement>> {
  /** Called when the iframe document body is ready for content */
  onLoad?: () => void;
}

export const IFrame = forwardRef<HTMLIFrameElement, IFrameProps>(
  function IFrame({ children, onLoad, ...props }, ref) {
    const frameRef = useRef<HTMLIFrameElement>(null);
    const [mountNode, setMountNode] = useState<HTMLElement | null>(null);
    useSyncWindowHeadNodes(frameRef, 'style, link[rel="stylesheet"]');

    useEffect(() => {
      const iframe = frameRef.current;
      if (!iframe) return;

      const controller = new AbortController();
      const signal = controller.signal;

      const updateMountNode = () => {
        const frameDocument = iframe.contentWindow?.document;
        if (frameDocument?.body) {
          // Inherit lang from parent so Safari uses the same line-breaking rules
          const lang = document.documentElement.lang;
          if (lang) {
            frameDocument.documentElement.lang = lang;
          }
          setMountNode(frameDocument.body);
          onLoad?.();
        }
      };

      // Try immediately
      updateMountNode();

      // Also listen for load events in case srcDoc triggers a reload
      iframe.addEventListener('load', updateMountNode, { signal });

      return () => controller.abort();
    }, [onLoad]);

    const contentWindow = frameRef?.current?.contentWindow;

    return (
      <div className={styles.root}>
        <iframe
          title="page preview"
          className={styles.frame}
          srcDoc="<!DOCTYPE html>"
          {...props}
          // This prop is deprecated, but the only way to remove potential scroll bars currently
          /* e.g., scrollbar-width: none; has no effect */
          scrolling="no"
          ref={mergeRefs(frameRef, ref)}
        >
          {mountNode && contentWindow && createPortal(children, mountNode)}
        </iframe>
        <div className={styles.eventBlocker} aria-hidden="true" />
      </div>
    );
  },
);

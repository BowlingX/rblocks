'use client';

import type React from 'react';
import { forwardRef, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSyncWindowHeadNodes } from '@/lib/components/frame/sync';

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

export const IFrame = forwardRef<
  HTMLIFrameElement,
  React.PropsWithChildren<React.HTMLAttributes<HTMLIFrameElement>>
>(function InnerFrame({ children, style, ...props }, ref) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [mountNode, setMountNode] = useState<HTMLElement | undefined | null>(
    null,
  );
  useSyncWindowHeadNodes(frameRef, 'style, link[rel="stylesheet"]');

  useEffect(() => {
    const iframe = frameRef.current;
    if (!iframe) return;

    const updateMountNode = () => {
      const frameDocument = iframe.contentWindow?.document;
      if (frameDocument?.body) {
        setMountNode(frameDocument.body);
      }
    };

    // Try immediately
    updateMountNode();

    // Also listen for load events in case srcDoc triggers a reload
    iframe.addEventListener('load', updateMountNode);
    return () => iframe.removeEventListener('load', updateMountNode);
  }, []);

  const contentWindow = frameRef?.current?.contentWindow;

  return (
    <div className="relative">
      <iframe
        title="page preview"
        style={{
          pointerEvents: 'none',
          width: '100%',
          height: '100%',
          position: 'absolute',
        }}
        srcDoc="<!DOCTYPE html>"
        {...props}
        // This prop is deprecated, but the only way to remove potential scroll bars currently
        /* e.g., scrollbar-width: none; has no effect */
        scrolling="no"
        ref={mergeRefs(frameRef, ref)}
      >
        {mountNode && contentWindow && createPortal(children, mountNode)}
      </iframe>
      {/* This is a workaround for safari, as otherwise the frame captures events, even when `pointerEvents` none... */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          background: 'transparent',
          // Ensure it's above the iframe
          zIndex: 1,
        }}
        aria-hidden="true"
      />
    </div>
  );
});

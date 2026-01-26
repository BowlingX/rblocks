'use client';

import { type CSSProperties, type ReactNode, useEffect, useRef } from 'react';
import { IFrame } from '@/components/cms/IFrameTest';
import * as iframeLayoutObserver from './editor-iframe-observer';
import { useEditorStore } from './editor-store';

// =============================================================================
// EDITOR IFRAME
// =============================================================================

interface EditorIframeProps {
  id: string;
  children: ReactNode;
  style?: CSSProperties;
  className?: string;
}

export function EditorIframe({
  id,
  children,
  style,
  className,
}: EditorIframeProps) {
  const registerIframe = useEditorStore((s) => s.registerIframe);
  const unregisterIframe = useEditorStore((s) => s.unregisterIframe);

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Register iframe on mount
  useEffect(() => {
    registerIframe({ id, iframeRef });
    return () => unregisterIframe(id);
  }, [id, registerIframe, unregisterIframe]);

  // Auto-resize iframe + start layout observer (re-setup on each iframe load)
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    let resizeObserver: ResizeObserver | undefined;

    const setupResizeObserver = () => {
      // Disconnect previous observer if any
      resizeObserver?.disconnect();

      const iframeDoc = iframe.contentWindow?.document;
      if (!iframeDoc?.body) return;

      resizeObserver = new ResizeObserver(() => {
        if (iframeDoc.body && containerRef.current) {
          const height = iframeDoc.body.scrollHeight;
          iframe.style.height = `${height}px`;
          containerRef.current.style.height = `${height}px`;
        }
      });
      resizeObserver.observe(iframeDoc.body);

      // (Re-)start centralized layout observer for this iframe
      iframeLayoutObserver.startObserving(id, iframe);
    };

    // Initial setup
    setupResizeObserver();

    // Re-setup when iframe loads (e.g., when srcDoc triggers a reload)
    iframe.addEventListener('load', setupResizeObserver);

    return () => {
      iframe.removeEventListener('load', setupResizeObserver);
      resizeObserver?.disconnect();
      iframeLayoutObserver.stopObserving(id);
    };
  }, [id]);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        border: '1px solid #ccc',
        borderRadius: '8px',
        minHeight: '200px',
        overflow: 'hidden',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        ...style,
      }}
    >
      <IFrame
        ref={iframeRef}
        style={{
          width: '100%',
          userSelect: 'none',
          WebkitUserSelect: 'none',
          pointerEvents: 'none',
        }}
      >
        {children}
      </IFrame>
    </div>
  );
}

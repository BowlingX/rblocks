'use client';

import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from 'react';
import { IFrame } from '@/components/cms/IFrameTest';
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
  const [iframeReady, setIframeReady] = useState(false);

  // Register iframe on mount
  useEffect(() => {
    registerIframe({ id, iframeRef });
    return () => unregisterIframe(id);
  }, [id, registerIframe, unregisterIframe]);

  // Handle iframe load
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    const handleLoad = () => {
      if (iframe.contentWindow?.document) {
        setIframeReady(true);
      }
    };

    if (iframe.contentWindow?.document.readyState === 'complete') {
      handleLoad();
    } else {
      const controller = new AbortController();
      iframe.addEventListener('load', handleLoad, {
        signal: controller.signal,
      });
      return () => controller.abort();
    }
  }, []);

  // Auto-resize iframe
  useEffect(() => {
    if (!iframeReady || !iframeRef.current?.contentWindow) return;

    const iframe = iframeRef.current;
    const iframeDoc = iframe?.contentWindow?.document;

    const resizeObserver = new ResizeObserver(() => {
      if (iframeDoc?.body && containerRef.current) {
        const height = iframeDoc.body.scrollHeight;
        iframe.style.height = `${height}px`;
        containerRef.current.style.height = `${height}px`;
      }
    });
    if (iframeDoc?.body) {
      resizeObserver.observe(iframeDoc.body);
    }
    return () => resizeObserver.disconnect();
  }, [iframeReady]);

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

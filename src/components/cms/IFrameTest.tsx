'use client'

import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import EditLayer from '@/components/cms/EditLayer'
import { useSyncWindowHeadNodes } from '@/lib/components/frame/sync'

export const IFrame = ({ children, ...props }: React.PropsWithChildren) => {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [mountNode, setMountNode] = useState<HTMLElement | undefined | null>(
    null,
  )
  useSyncWindowHeadNodes(frameRef, 'style, link[rel="stylesheet"]')
  useEffect(() => {
    const frameDocument = frameRef?.current?.contentWindow?.document
    if (frameDocument) {
      setMountNode(frameDocument.body)
    }
  }, [])

  const contentWindow = frameRef?.current?.contentWindow

  return (
    <iframe
      title="page preview"
      style={{
        pointerEvents: 'none',
        width: '1024px',
        height: '768px',
        position: 'absolute',
      }}
      srcDoc="<!DOCTYPE html>"
      {...props}
      ref={frameRef}
    >
      {mountNode &&
        contentWindow &&
        createPortal(
          <>
            {children}
            <EditLayer window={contentWindow} />
          </>,
          mountNode,
        )}
    </iframe>
  )
}

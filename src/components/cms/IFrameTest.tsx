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

  return (
    <iframe
      title="page preview"
      style={{ width: '100vw', height: '100vh' }}
      srcDoc="<!DOCTYPE html>"
      {...props}
      ref={frameRef}
    >
      {mountNode &&
        frameRef.current?.contentWindow &&
        createPortal(
          <div className="min-h-screen">
            {children}
            <EditLayer window={frameRef?.current?.contentWindow} />
          </div>,
          mountNode,
        )}
    </iframe>
  )
}

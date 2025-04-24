'use client'

import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import EditLayer from '@/components/cms/EditLayer'

export const IFrame = ({ children, ...props }: React.PropsWithChildren) => {
  const frameRef = useRef<HTMLIFrameElement>(null)
  const [mountNode, setMountNode] = useState<HTMLElement | undefined | null>(
    null,
  )

  useEffect(() => {
    console.log(window.document.querySelectorAll('style, link[rel="stylesheet"]'))
    setMountNode(frameRef?.current?.contentWindow?.document?.body)
  }, [])

  return (
    <iframe
      style={{ width: '100vw', height: '100vh' }}
      srcDoc="<!DOCTYPE html>"
      {...props}
      ref={frameRef}
    >
      {mountNode &&frameRef.current?.contentWindow &&
        createPortal(
          <>
            {children}
            {/* The Editor UI Layer (Client Component) */}
            <EditLayer window={frameRef?.current?.contentWindow} />
          </>,
          mountNode,
        )}
    </iframe>
  )
}

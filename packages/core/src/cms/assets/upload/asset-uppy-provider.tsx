'use client'

import type { ComponentProps, ReactNode } from 'react'

import { UppyContextProvider, useUppyEvent } from '@uppy/react'

import { useToast } from '#ui/toast'

import type { AssetUppy } from './create-asset-uppy.js'

type ContextUppy = ComponentProps<typeof UppyContextProvider>['uppy']

interface AssetUppyProviderProps {
  uppy: AssetUppy
  children: ReactNode
}

/** Hands an asset Uppy to the Uppy hooks below it and reports the files it refuses. */
export function AssetUppyProvider({ uppy, children }: AssetUppyProviderProps) {
  const toast = useToast()
  useUppyEvent(uppy, 'restriction-failed', (_file, restrictionError) => {
    toast.add({ title: restrictionError.message, type: 'error' })
  })
  return (
    <UppyContextProvider uppy={uppy as unknown as ContextUppy}>
      {children}
    </UppyContextProvider>
  )
}

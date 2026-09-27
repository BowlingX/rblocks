'use client'

import { type ReactNode, use } from 'react'

import { createPortal } from 'react-dom'

import { AboveRegion } from './above-region.js'

/** Alerts that sit on the backdrop above the dialog surface; several stack in render order. */
export function Above({ children }: { children: ReactNode }) {
  const region = use(AboveRegion)
  if (region === undefined) return children
  return region ? createPortal(children, region) : null
}

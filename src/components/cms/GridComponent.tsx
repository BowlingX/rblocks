// components/cms/GridComponent.tsx (RSC - Layout Component)
import React from 'react'
import type { GridData } from '@/lib/cms-data'

interface GridComponentProps {
  data: GridData
  children: React.ReactNode // Will receive rendered child elements
}

// This is a Server Component
const GridComponent: React.FC<GridComponentProps> = ({ data, children }) => {
  console.log(`RSC: Rendering Grid with ${data.columns} columns`)


  return <>{children}</>
}

export default GridComponent

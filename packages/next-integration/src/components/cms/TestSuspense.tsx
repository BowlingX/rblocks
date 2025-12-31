'use client'

import React, { ComponentType } from 'react'


interface Props {
  components: ComponentType<never>[]
}

export const TestSuspense = ({ components }: Props) => {
  const T = components[0]
  return (
    <div>
      <T />
    </div>
  )
}

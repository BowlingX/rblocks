'use client'

import { useState } from 'react'

import { FloatingBottomBar, Tool } from '#ui/layout/floating-bottom-bar'

export const AppShellBottomBar = () => {
  const [tool, setTool] = useState<Tool>('select')
  const [darkMode, setDarkMode] = useState(false)

  return (
    <FloatingBottomBar
      tool={tool}
      onToolChange={setTool}
      zoom={100}
      darkMode={darkMode}
      onDarkModeChange={setDarkMode}
    />
  )
}

'use client'

import { ComponentProps, lazy, useEffect, useState } from 'react'

import '#style.css'
import { ThemeProvider } from '#ui/theme'

const Provider = lazy(() =>
  import('#app/routes.jsx').then((m) => ({ default: m.Provider })),
)

const Loader = () => <div>Loading...</div>

type Props = ComponentProps<typeof Provider>

export const Main = (props: Props) => {
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(false)
  }, [])
  if (loading) return <Loader />
  return (
    <ThemeProvider>
      <Provider {...props} />
    </ThemeProvider>
  )
}

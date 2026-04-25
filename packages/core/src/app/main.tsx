'use client'

import { ComponentProps, lazy } from 'react'

import '#style.css'
import { AuthClientProvider } from '#app/auth/client.jsx'
import { AppLoader } from '#app/ui/app-loader/app-loader.jsx'
import { ThemeProvider } from '#ui/theme'

const Provider = lazy(() =>
  import('#app/routes.jsx').then((m) => ({ default: m.Provider })),
)

type Props = ComponentProps<typeof AuthClientProvider>

export const Main = (props: Props) => {
  return (
    <AuthClientProvider {...props}>
      <ThemeProvider>
        <AppLoader>
          <Provider />
        </AppLoader>
      </ThemeProvider>
    </AuthClientProvider>
  )
}

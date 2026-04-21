'use client'

import { ComponentProps, useMemo } from 'react'

import { RouteObject, createHashRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'

import { AuthClientProvider } from '#auth/client.jsx'

import { App } from './app.js'

const routes = [
  {
    path: '/',
    Component: App,
    HydrateFallback: () => {
      return <div>Loading...</div>
    },
    children: [
      {
        path: '/hello',
        lazy: async () => {
          const { SomeRoute } = await import('#app/some-route.jsx')
          return { Component: SomeRoute }
        },
      },
    ],
  },
] satisfies RouteObject[]

type Props = Pick<
  ComponentProps<typeof AuthClientProvider>,
  'baseURL' | 'basePath'
>

export const Provider = (props: Props) => {
  const router = useMemo(() => createHashRouter(routes), [])

  return (
    <AuthClientProvider {...props}>
      <RouterProvider router={router} />
    </AuthClientProvider>
  )
}

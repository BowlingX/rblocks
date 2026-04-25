'use client'

import { useMemo } from 'react'

import { RouteObject, createHashRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'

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

export const Provider = () => {
  const router = useMemo(() => createHashRouter(routes), [])

  return <RouterProvider router={router} />
}

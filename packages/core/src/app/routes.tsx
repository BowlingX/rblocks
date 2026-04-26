'use client'

import { useMemo } from 'react'

import { RouteObject, createHashRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'

import { AppLayout } from '#app/layouts/app-layout'
import { EmptyState } from '#app/routes/empty-state'

const routes = [
  {
    path: '/',
    Component: AppLayout,
    HydrateFallback: () => null,
    children: [
      { index: true, Component: EmptyState },
      { path: '*', Component: EmptyState },
    ],
  },
] satisfies RouteObject[]

export const Provider = () => {
  const router = useMemo(() => createHashRouter(routes), [])

  return <RouterProvider router={router} />
}

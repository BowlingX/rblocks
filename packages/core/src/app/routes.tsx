'use client'

import { RouteObject, createHashRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'

import { AuthRedirectGate } from '#app/auth/auth-redirect-gate.jsx'
import { AuthorizeAppRoute } from '#app/auth/authorize-app'
import { EmailChangedRoute } from '#app/auth/email-changed-screen.jsx'
import { ResetPasswordRoute } from '#app/auth/reset-password-screen.jsx'
import { AppLayout } from '#app/layouts/app-layout'
import { DocumentRoute } from '#app/routes/editor/documents/document-route.jsx'
import { EmptyState } from '#app/routes/empty-state'
import {
  RootErrorBoundary,
  RouteErrorBoundary,
} from '#app/routes/route-error-boundary.jsx'
import {
  EMAIL_CHANGED_PATH,
  OAUTH_AUTHORIZE_PATH,
  RESET_PASSWORD_PATH,
} from '#auth-actions'

const routes = [
  {
    Component: AuthRedirectGate,
    HydrateFallback: () => null,
    ErrorBoundary: RootErrorBoundary,
    children: [
      {
        path: EMAIL_CHANGED_PATH,
        Component: EmailChangedRoute,
      },
      {
        path: RESET_PASSWORD_PATH,
        Component: ResetPasswordRoute,
      },
      {
        path: OAUTH_AUTHORIZE_PATH,
        Component: AuthorizeAppRoute,
      },
      {
        path: '/',
        Component: AppLayout,
        children: [
          {
            ErrorBoundary: RouteErrorBoundary,
            children: [
              { index: true, Component: EmptyState },
              {
                path: 'documents/:documentTreeId/*',
                Component: DocumentRoute,
              },
              {
                path: 'symbols/:symbolTreeId/*',
                Component: DocumentRoute,
              },
              {
                path: 'templates/:templateTreeId/*',
                Component: DocumentRoute,
              },
              { path: '*', Component: EmptyState },
            ],
          },
        ],
      },
    ],
  },
] satisfies RouteObject[]

const router = createHashRouter(routes)

export const Provider = () => <RouterProvider router={router} />

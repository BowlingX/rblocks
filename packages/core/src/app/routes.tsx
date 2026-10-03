'use client'

import { RouteObject, createHashRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'

import { AuthRedirectGate } from '#app/auth/auth-redirect-gate.jsx'
import { AuthorizeAppRoute } from '#app/auth/authorize-app'
import { EmailChangedRoute } from '#app/auth/email-changed-screen.jsx'
import { ResetPasswordRoute } from '#app/auth/reset-password-screen.jsx'
import { AppLayout } from '#app/layouts/app-layout'
import { LazyDocumentRoute } from '#app/routes/editor/lazy.js'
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
import { TooltipProvider } from '#ui/tooltip'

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
                Component: LazyDocumentRoute,
              },
              {
                path: 'symbols/:symbolTreeId/*',
                Component: LazyDocumentRoute,
              },
              {
                path: 'templates/:templateTreeId/*',
                Component: LazyDocumentRoute,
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

export const Provider = () => (
  <TooltipProvider>
    <RouterProvider router={router} />
  </TooltipProvider>
)

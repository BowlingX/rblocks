'use client'

import { useEffect, useRef } from 'react'

import {
  Navigate,
  Outlet,
  createMemoryRouter,
  useLocation,
  useNavigate,
} from 'react-router'

import type { ToolResultParams } from './bridge/host-types.js'

import { useHostLink, useHostSignals } from './bridge/host-provider.js'
import {
  routeForTarget,
  targetOfToolResult,
} from './bridge/tool-result-target.js'
import { useAppConfig } from './config-context.js'
import { problemOfToolResult } from './snapshot/tool-problem.js'
import {
  Failed,
  HostGate,
  RouteFailed,
  Standalone,
  Waiting,
} from './views/states.js'
import { TargetRoute } from './views/target-route.js'

function routeOf(result: ToolResultParams) {
  const target = targetOfToolResult(result)
  if (target) return { path: routeForTarget(target), state: target }
  if (result.isError) return { path: '/failed', state: result }
  return null
}

function TargetNavigator() {
  const { toolResult } = useHostSignals()
  const navigate = useNavigate()
  const navigatedRef = useRef<typeof toolResult>(null)
  useEffect(() => {
    if (!toolResult || navigatedRef.current === toolResult) return
    navigatedRef.current = toolResult
    const route = routeOf(toolResult)
    if (route) void navigate(route.path, { replace: true, state: route.state })
  }, [toolResult, navigate])
  return null
}

function Root() {
  const { status } = useHostLink()
  return (
    <>
      <TargetNavigator />
      <HostGate status={status}>
        <Outlet />
      </HostGate>
    </>
  )
}

function IdleRoute() {
  const { status } = useHostLink()
  const { editorUrl } = useAppConfig()
  return status === 'standalone' ? (
    <Standalone editorUrl={editorUrl} />
  ) : (
    <Waiting />
  )
}

function FailedRoute() {
  const { state } = useLocation()
  return <Failed message={problemOfToolResult(state as ToolResultParams)} />
}

export function createAppRouter() {
  return createMemoryRouter([
    {
      path: '/',
      Component: Root,
      ErrorBoundary: RouteFailed,
      children: [
        {
          ErrorBoundary: RouteFailed,
          children: [
            { index: true, Component: IdleRoute },
            { path: 'failed', Component: FailedRoute },
            { path: ':kind', Component: TargetRoute },
            { path: '*', element: <Navigate to="/" replace /> },
          ],
        },
      ],
    },
  ])
}

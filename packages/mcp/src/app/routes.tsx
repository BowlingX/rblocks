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

import { messages } from './app.lang.js'
import { useHostLink, useHostSignals } from './bridge/host-provider.js'
import {
  routeForTarget,
  targetOfToolResult,
  textOfToolResult,
} from './bridge/tool-result-target.js'
import { useAppConfig } from './config-context.js'
import { Failed, Standalone, Waiting, hostFailure } from './views/states.js'
import { TargetRoute } from './views/target-route.js'

function routeOf(result: ToolResultParams) {
  const target = targetOfToolResult(result)
  if (target) return { path: routeForTarget(target), state: target }
  if (result.isError) {
    return { path: '/failed', state: { message: textOfToolResult(result) } }
  }
  return null
}

/** Every tool result the host delivers becomes the current route. */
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
      {hostFailure(status) ?? <Outlet />}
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
  const text = (state as { message?: string | null } | null)?.message
  return <Failed message={text ?? messages.unreadable} />
}

export function createAppRouter() {
  return createMemoryRouter([
    {
      path: '/',
      Component: Root,
      children: [
        { index: true, Component: IdleRoute },
        { path: 'failed', Component: FailedRoute },
        { path: ':kind', Component: TargetRoute },
        { path: '*', element: <Navigate to="/" replace /> },
      ],
    },
  ])
}

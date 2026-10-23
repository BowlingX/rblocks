'use client'

import {
  type MouseEvent,
  startTransition,
  useCallback,
  useEffect,
  useOptimistic,
  useRef,
} from 'react'

import { useIntl } from 'react-intl'
import { Link, useLocation, useNavigate } from 'react-router'

import { WorkspaceBreadcrumb } from '#app/breadcrumb'
import { COLLECTIONS_PATH, useIsCmsRoute } from '#app/routes/cms/cms-path.js'
import { preloadCollectionsRoute } from '#app/routes/cms/lazy.js'
import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { SegmentedNav } from '#ui/layout/segmented-nav'
import { isPlainClick } from '#utils/is-plain-click.js'

import { messages } from './app-shell-topbar.lang.js'

type Area = 'canvas' | 'cms'

const AREA_ROOT: Record<Area, string> = { canvas: '/', cms: COLLECTIONS_PATH }

export function AppShellBreadcrumb() {
  return useIsCmsRoute() ? null : <WorkspaceBreadcrumb />
}

/** Switches between the canvas and the CMS, returning to where each was left. */
export function AppShellAreaNav() {
  const intl = useIntl()
  const navigate = useNavigate()
  const location = useLocation()
  const area: Area = useIsCmsRoute() ? 'cms' : 'canvas'
  const [shownArea, showArea] = useOptimistic(area)
  const lastPaths = useRef<Partial<Record<Area, string>>>({})
  const { collections } = useWorkspaceConfig()

  useEffect(() => {
    lastPaths.current[area] = location.pathname + location.search
  }, [area, location.pathname, location.search])

  const switchArea = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      const target = event.currentTarget.dataset['area'] as Area
      if (target === area || !isPlainClick(event)) return
      event.preventDefault()
      const path = lastPaths.current[target] ?? AREA_ROOT[target]
      startTransition(async () => {
        showArea(target)
        await navigate(path)
      })
    },
    [area, navigate, showArea],
  )

  if (!collections || Object.keys(collections).length === 0) return null

  const link = (target: Area) => {
    const preload = target === 'cms' ? preloadCollectionsRoute : undefined
    return (
      <Link
        to={AREA_ROOT[target]}
        data-area={target}
        onClick={switchArea}
        onPointerEnter={preload}
        onFocus={preload}
      />
    )
  }
  return (
    <SegmentedNav.Root
      label={intl.formatMessage(messages.areas)}
      activeKey={shownArea}
    >
      <SegmentedNav.Link
        active={shownArea === 'canvas'}
        render={link('canvas')}
      >
        {intl.formatMessage(messages.canvas)}
      </SegmentedNav.Link>
      <SegmentedNav.Link active={shownArea === 'cms'} render={link('cms')}>
        {intl.formatMessage(messages.cms)}
      </SegmentedNav.Link>
    </SegmentedNav.Root>
  )
}

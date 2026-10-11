'use client'

import { type MouseEvent, useCallback, useEffect, useRef } from 'react'

import { useIntl } from 'react-intl'
import { Link, useLocation, useNavigate } from 'react-router'

import { WorkspaceBreadcrumb } from '#app/breadcrumb'
import { COLLECTIONS_PATH, useIsCmsRoute } from '#app/routes/cms/cms-path.js'
import { useWorkspaceConfig } from '#app/workspace-config.jsx'
import { SegmentedNav } from '#ui/layout/segmented-nav'

import { messages } from './app-shell-topbar.lang.js'

type Area = 'canvas' | 'cms'

const AREA_ROOT: Record<Area, string> = { canvas: '/', cms: COLLECTIONS_PATH }

/** The open document's breadcrumb; the CMS has none. */
export function AppShellBreadcrumb() {
  return useIsCmsRoute() ? null : <WorkspaceBreadcrumb />
}

/** Switches between the canvas and the CMS, returning to where each was left. */
export function AppShellAreaNav() {
  const intl = useIntl()
  const navigate = useNavigate()
  const location = useLocation()
  const area: Area = useIsCmsRoute() ? 'cms' : 'canvas'
  const lastPaths = useRef<Partial<Record<Area, string>>>({})
  const { collections } = useWorkspaceConfig()

  useEffect(() => {
    lastPaths.current[area] = location.pathname + location.search
  }, [area, location.pathname, location.search])

  const returnToArea = useCallback(
    (event: MouseEvent<HTMLAnchorElement>) => {
      const target = event.currentTarget.dataset['area'] as Area
      const last = lastPaths.current[target]
      if (target === area || !last) return
      event.preventDefault()
      void navigate(last)
    },
    [area, navigate],
  )

  if (!collections || Object.keys(collections).length === 0) return null

  const link = (target: Area) => (
    <Link to={AREA_ROOT[target]} data-area={target} onClick={returnToArea} />
  )
  return (
    <SegmentedNav.Root label={intl.formatMessage(messages.areas)}>
      <SegmentedNav.Link active={area === 'canvas'} render={link('canvas')}>
        {intl.formatMessage(messages.canvas)}
      </SegmentedNav.Link>
      <SegmentedNav.Link active={area === 'cms'} render={link('cms')}>
        {intl.formatMessage(messages.cms)}
      </SegmentedNav.Link>
    </SegmentedNav.Root>
  )
}

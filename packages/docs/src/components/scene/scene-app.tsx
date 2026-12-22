'use client'

import { type ComponentProps, type ReactNode, useEffect } from 'react'

import { LanguageProviderBase } from '@rblocks/core/app/intl'
import { AppSkeleton } from '@rblocks/core/app/ui/app-skeleton'
import { ThemeProvider } from '@rblocks/core/ui/theme'
import { TooltipProvider } from '@rblocks/core/ui/tooltip'

import { MockCmsProvider } from '../cms-mock/mock-cms-provider'
import { useResolvedScheme } from '../use-resolved-scheme'
import { markSceneReady } from './scene-frame'

interface SceneAppProps extends Pick<
  ComponentProps<typeof MockCmsProvider>,
  'assets' | 'operations'
> {
  children: ReactNode
}

/** The app around a scene that a homepage frame shows; the scene takes no input. */
export function SceneApp({ children, ...cms }: SceneAppProps) {
  const scheme = useResolvedScheme()
  useEffect(() => {
    document.body.inert = true
  }, [])
  return (
    <ThemeProvider theme={scheme} className="editor-scene">
      <LanguageProviderBase locale="en" fallback={<AppSkeleton />}>
        <MockCmsProvider assetScope="/scene/" {...cms}>
          <TooltipProvider>{children}</TooltipProvider>
        </MockCmsProvider>
      </LanguageProviderBase>
    </ThemeProvider>
  )
}

interface ScenePaneProps {
  className?: string
  children: ReactNode
}

/** A view that fills the frame; a narrow frame leaves out its sidebar. */
export function ScenePane({ className = '', children }: ScenePaneProps) {
  useEffect(markSceneReady, [])
  return (
    <div
      className={`h-dvh max-[58rem]:[&>:first-child>:first-child]:hidden! ${className}`}
    >
      {children}
    </div>
  )
}

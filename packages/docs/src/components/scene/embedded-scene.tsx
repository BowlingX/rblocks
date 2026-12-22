import type { ComponentPropsWithRef } from 'react'

import { basePath } from '@/lib/site'

interface EmbeddedSceneProps extends Pick<
  ComponentPropsWithRef<'iframe'>,
  'ref' | 'className' | 'loading'
> {
  /** Path of the scene's page, or none to load it later. */
  path: string | undefined
  title: string
}

/** A page of this site that shows a scene, visible once that is ready, and takes no input. It fills its parent, drawn at the size that `--scale` sets there. */
export function EmbeddedScene({
  path,
  title,
  className,
  ...frame
}: EmbeddedSceneProps) {
  return (
    // oxlint-disable-next-line react/iframe-missing-sandbox -- runs scripts and reads its position from this element, which a sandbox cannot allow and still restrict anything
    <iframe
      {...frame}
      src={path && `${basePath}${path}`}
      title={title}
      className={`size-[calc(100%/var(--scale))] origin-top-left scale-(--scale) opacity-0 transition-opacity duration-300 ease-out data-ready:opacity-100 ${className ?? ''}`}
      inert
    />
  )
}

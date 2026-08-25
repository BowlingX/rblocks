'use client'

import {
  type CSSProperties,
  type RefObject,
  useEffect,
  useMemo,
  useRef,
} from 'react'

import type { ImageTransform, PixelSize } from './image-transform.js'
import type { useCropDrag } from './use-crop-drag.js'

import { CropOverlay } from './crop-overlay.js'
import { isQuarterTurn, visualOrientation } from './image-transform.js'
import styles from './styles.module.css'

type Drag = ReturnType<typeof useCropDrag>

interface ImageStageProps {
  src: string
  alt?: string
  placeholderSrc?: string
  intrinsicSize: PixelSize
  value: ImageTransform
  rotatorRef: RefObject<HTMLDivElement | null>
  drag: Drag
  showGuides: boolean
  showFocalPoint: boolean
  focusedControl: string | null
}

export function ImageStage({
  src,
  alt,
  placeholderSrc,
  intrinsicSize,
  value,
  rotatorRef,
  drag,
  showGuides,
  showFocalPoint,
  focusedControl,
}: ImageStageProps) {
  // Carrying the last rendered count forward is what makes a rotation animate
  // the short way round; re-rendering the same value resolves to the same count.
  const turnsRef = useRef(0)
  const visual = visualOrientation(value, turnsRef.current)
  useEffect(() => {
    turnsRef.current = visual.turns
  }, [visual.turns])

  const frameStyle = useMemo(
    () =>
      ({
        '--aspect': intrinsicSize.width / intrinsicSize.height,
      }) as CSSProperties,
    [intrinsicSize.height, intrinsicSize.width],
  )

  const mirrorStyle = useMemo(
    () =>
      ({
        '--mirror-x': visual.mirrorX ? -1 : 1,
        '--mirror-y': visual.mirrorY ? -1 : 1,
      }) as CSSProperties,
    [visual.mirrorX, visual.mirrorY],
  )

  const rotatorStyle = useMemo(
    () => ({ '--turns': visual.turns }) as CSSProperties,
    [visual.turns],
  )

  const imageStyle = useMemo(
    () =>
      placeholderSrc
        ? { backgroundImage: `url(${placeholderSrc})` }
        : undefined,
    [placeholderSrc],
  )

  return (
    <div className={styles['viewport']}>
      <div
        className={styles['frame']}
        data-quarter-turn={isQuarterTurn(value.rotate)}
        style={frameStyle}
      >
        <div className={styles['mirror']} style={mirrorStyle}>
          <div
            ref={rotatorRef}
            className={styles['rotator']}
            data-testid="image-editor-frame"
            style={rotatorStyle}
          >
            {/* oxlint-disable-next-line next/no-img-element */}
            <img
              className={styles['image']}
              src={src}
              alt={alt ?? ''}
              draggable={false}
              decoding="async"
              style={imageStyle}
            />
            <CropOverlay
              value={value}
              handlers={drag.handlers}
              dragKind={drag.dragKind}
              showGuides={showGuides}
              showFocalPoint={showFocalPoint}
              focusedControl={focusedControl}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

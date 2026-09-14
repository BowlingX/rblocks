import { useState } from 'react'

import type { ImageTransform, PixelSize } from './image-transform.js'

import { ImageEditor, type ImageEditorProps } from './image-editor.js'
import { LANDSCAPE, testImage } from './image-editor.story-fixtures.js'
import { DEFAULT_IMAGE_TRANSFORM } from './image-transform.js'

const HARNESS_STYLE = { blockSize: 520, display: 'grid' } as const

type HarnessProps = Omit<
  ImageEditorProps,
  'value' | 'onValueChange' | 'src' | 'intrinsicSize'
> & {
  initial?: ImageTransform
  intrinsicSize?: PixelSize
}

export function ImageEditorHarness({
  initial,
  intrinsicSize = LANDSCAPE,
  ...rest
}: HarnessProps) {
  const [value, setValue] = useState(initial ?? DEFAULT_IMAGE_TRANSFORM)
  return (
    <div style={HARNESS_STYLE}>
      <ImageEditor
        {...rest}
        src={testImage(intrinsicSize)}
        intrinsicSize={intrinsicSize}
        value={value}
        onValueChange={setValue}
      />
    </div>
  )
}

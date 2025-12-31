// components/cms/ImageComponent.tsx (RSC)
import React from 'react'
import { z } from 'zod'


const schema = z.object({
  src: z.string(),
  alt: z.string().optional(),
  width: z.number().optional(),
  height: z.number().optional()
})

interface ImageComponentProps {
  data: z.infer<typeof schema>
}

// This is a Server Component by default
const ImageComponent: React.FC<ImageComponentProps> = async ({ data }) => {
  return (
    <img
      src={data.src}
      alt={data.alt}
      width={data.width}
      height={data.height}
      className="aspect-video object-cover max-h-full min-w-full"
    />
  )
}

export default ImageComponent

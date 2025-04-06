// lib/cms-data.ts

// Define basic shapes for our node data based on hypothetical schemas
export interface TextData {
  content: string
  tag?: 'p' | 'h1' | 'h2' | 'h3' // Example schema-derived prop
}

export interface ImageData {
  src: string
  alt: string
  width?: number
  height?: number
}

export interface GridData {
  columns: number
  rows: number
  gap: string
}

// Layout properties specifically for children within a Grid
export interface GridItemLayout {
  gridColumnStart: number
  gridColumnSpan: number
  gridRowStart: number
  gridRowSpan: number
}

// Union type for all possible data payloads
type NodeData = TextData | ImageData | GridData

// The core Node structure
export interface CmsNode {
  id: string // Unique identifier for the node
  type: 'grid' | 'text' | 'image' // The type of component to render
  data: NodeData // Data conforming to the node type's schema
  layout?: Partial<GridItemLayout> // Optional layout properties (used by grid children)
  children?: this[]
}

// Example page structure
const examplePageTree: () => CmsNode = () => ({
  id: 'root-grid',
  type: 'grid',
  data: {
    columns: 12,
    gap: '1rem',
    rows: 4,
  } as GridData,
  children: [
    {
      id: 'text-1',
      type: 'text',
      data: {
        content: 'Hello, Server Component World!',
        tag: 'h1',
      },
      layout: {
        // Position within the root-grid
        gridColumnStart: 1,
        gridColumnSpan: 12,
        gridRowStart: 1,
        gridRowSpan: 1,
      },
      children: [],
    },
    {
      id: 'image-1',
      type: 'image',
      data: {
        src: 'https://via.placeholder.com/400x200?text=Image+1',
        alt: 'Placeholder Image 1',
        width: 400,
        height: 200,
      },
      layout: {
        gridColumnStart: 1,
        gridColumnSpan: 6,
        gridRowStart: 2,
        gridRowSpan: 1,
      },
      children: [],
    },
    {
      id: 'text-2',
      type: 'text',
      data: {
        content: 'This text component includes a client-side interaction.',
        tag: 'p',
      },
      layout: {
        gridColumnStart: 7,
        gridColumnSpan: 6,
        gridRowStart: 2,
        gridRowSpan: 1,
      },
      children: [], // Text usually doesn't have CMS children
    },
    {
      id: 'grid-2',
      type: 'grid',
      data: {
        columns: 2,
        rows: 2,
        gap: '1rem',
      } as GridData,
      layout: {
        gridColumnStart: 1,
        gridColumnSpan: 6,
        gridRowStart: 3,
        gridRowSpan: 2,
      },
      children: [
        {
          id: 'text-4',
          type: 'text',
          data: {
            content: 'This text component includes a client-side interaction.',
            tag: 'p',
          },
          layout: {
            gridColumnStart: 1,
            gridColumnSpan: 1,
            gridRowStart: 1,
            gridRowSpan: 1,
          },
          children: [], // Text usually doesn't have CMS children
        },
      ], // Text usually doesn't have CMS children
    },
  ],
})

// Simulate fetching the tree
export const getTree = async (): Promise<CmsNode> => {
  // In a real app, fetch this from your CMS API
  await new Promise((resolve) => setTimeout(resolve, 50)) // Simulate network latency
  return examplePageTree()
}

import React, { useState, useRef, useEffect } from 'react'
import type { Meta, StoryObj } from '@storybook/react'
import { Selector } from '@/lib/components/selector/selector'

const meta: Meta<typeof Selector> = {
  title: 'Components/Selector',
  component: Selector,
  parameters: {
    layout: 'centered',
  },
}

export default meta

type Story = StoryObj<typeof Selector>

// Create some example elements
const elements = [
  {
    id: 'element1',
    left: 50,
    top: 50,
    width: 100,
    height: 100,
    color: 'bg-red-200',
    zIndex: 1,
  },
  {
    id: 'element2',
    left: 200,
    top: 50,
    width: 100,
    height: 100,
    color: 'bg-blue-200',
    zIndex: 2,
  },
  {
    id: 'element3',
    left: 50,
    top: 200,
    width: 100,
    height: 100,
    color: 'bg-green-200',
    zIndex: 3,
  },
  {
    id: 'element4',
    left: 200,
    top: 200,
    width: 100,
    height: 100,
    color: 'bg-yellow-200',
    zIndex: 4,
  },
  {
    id: 'overlay',
    left: 125,
    top: 125,
    width: 150,
    height: 150,
    color: 'bg-purple-200',
    zIndex: 100,
  },
]

const SelectorDemo = () => {
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [elementsMap, setElementsMap] = useState<Map<string, HTMLElement>>(
    new Map(),
  )
  const elementsRef = useRef<{ [key: string]: HTMLElement | null }>({})

  useEffect(() => {
    const newMap = new Map<string, HTMLElement>()

    elements.forEach((element) => {
      const el = elementsRef.current[element.id]
      if (el) {
        newMap.set(element.id, el)
      }
    })

    setElementsMap(newMap)
  }, [])

  const handleSelectionComplete = async (ids: Promise<HTMLElement[]>) => {
    setSelectedIds((await ids).map((el) => el.id))
  }

  const ref = useRef<HTMLDivElement>(null)

  return (
    <div
      ref={ref}
      className="relative h-[400px] w-[500px] overflow-hidden border border-gray-300"
    >
      <Selector
        container={ref.current}
        elementsMap={elementsMap}
        onSelection={handleSelectionComplete}
      />

      {elements.map((element) => (
        <div
          key={element.id}
          id={element.id}
          ref={(el) => void (elementsRef.current[element.id] = el)}
          className={`absolute ${element.color} ${
            selectedIds.includes(element.id) ? 'ring-2 ring-blue-500' : ''
          } ${element.id === 'overlay' ? 'shadow-lg' : ''}`}
          style={{
            left: element.left,
            top: element.top,
            width: element.width,
            height: element.height,
            zIndex: element.zIndex,
          }}
        >
          <div className="flex h-full flex-col items-center justify-center text-xs">
            <div>{element.id}</div>
            <div>z-index: {element.zIndex}</div>
          </div>
        </div>
      ))}

      <div className="bg-opacity-80 absolute right-2 bottom-2 left-2 bg-white p-2 text-sm">
        <div className="mb-1 font-bold">Demo</div>
        <div>
          Selected: {selectedIds.length > 0 ? selectedIds.join(', ') : 'None'}
        </div>
      </div>
    </div>
  )
}

// Define the story
export const Default: Story = {
  render: () => <SelectorDemo />,
}

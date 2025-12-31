// components/cms/TextClientComponent.tsx (Client Component)
'use client' // <--- Mark as Client Component

import React, { useState, useEffect } from 'react'

interface TextClientComponentProps {
  initialContent?: string
}

const TextClientComponent: React.FC<TextClientComponentProps> = ({
  initialContent = 'bla',
}) => {
  const [count, setCount] = useState(0)

  useEffect(() => {
    console.log(
      `Client: TextClientComponent hydrated for "${initialContent.substring(0, 20)}..."`,
    )
  }, [initialContent])

  return (
    <div
      style={{ border: '1px dashed blue', padding: '5px', marginTop: '10px' }}
    >
      <p>
        <em>(Client Component Zone)</em>
      </p>
      <p>Interactive Counter: {count}</p>
      <button onClick={() => setCount((c) => c + 1)}>Increment</button>
    </div>
  )
}

export default TextClientComponent

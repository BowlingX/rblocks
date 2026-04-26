'use client'

import { type PropsWithChildren, useEffect, useRef, useState } from 'react'

import { Hocuspocus } from '@rblocks/core/app/sync'
import * as Y from 'yjs'

type Props = PropsWithChildren & {
  id: string
}

export const TestHocuspocus = ({ children, id }: Props) => {
  const document = useRef(new Y.Doc())

  const [thisId, setId] = useState<string>()

  useEffect(() => {
    const docName = id || crypto.randomUUID()

    setId(docName)
  }, [id])

  return thisId ? (
    <Hocuspocus id={thisId} document={document.current}>
      {children}
    </Hocuspocus>
  ) : null
}

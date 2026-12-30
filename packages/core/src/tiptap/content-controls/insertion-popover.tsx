'use client'

import { useCallback, useRef } from 'react'

import type { Editor } from '@tiptap/core'

import type { DialogSubject } from '#ui/dialog'

import { AddBlockPopover } from '#tiptap/block-picker'
import { type BlockField, blockIndex } from '#tiptap/blocks'

import type { Box } from './box.js'

import { Spot } from './spot.js'

export interface Insertion {
  readonly block: number
  /** The + as it was clicked. */
  readonly rect: Box
}

/** Undefined for a block someone else removed. */
function indexAfter(editor: Editor, block: number) {
  const index = blockIndex(editor, block)
  return index === undefined ? undefined : index + 1
}

interface InsertionPopoverProps extends BlockField {
  editor: Editor
  subject: Insertion
  insertion: DialogSubject<Insertion>
  isHidden: boolean
}

/** Picks the block to add after the one whose + was clicked. */
export function InsertionPopover({
  editor,
  subject: { block, rect },
  insertion,
  isHidden,
  ...field
}: InsertionPopoverProps) {
  const spotRef = useRef<HTMLDivElement>(null)
  const indexOf = useCallback((ed: Editor) => indexAfter(ed, block), [block])
  return (
    <>
      <Spot ref={spotRef} rect={rect} />
      <AddBlockPopover
        editor={editor}
        anchor={spotRef}
        open={insertion.open}
        isHidden={isHidden}
        onOpenChange={insertion.onOpenChange}
        indexOf={indexOf}
        {...field}
      />
    </>
  )
}

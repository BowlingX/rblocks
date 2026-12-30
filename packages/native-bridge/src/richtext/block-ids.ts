import type { FieldEditor } from './richtext-store.js'

type Block = FieldEditor['state']['doc']

interface NamedBlocks {
  readonly blocks: readonly Block[]
  readonly ids: readonly number[]
}

const namedByEditor = new WeakMap<FieldEditor, NamedBlocks>()

let lastId = 0

function blocksOf({ state }: FieldEditor) {
  const blocks: Block[] = []
  state.doc.forEach((block) => blocks.push(block))
  return blocks
}

/** Blocks unchanged at both ends keep their ids, those edited in between keep them in order. */
function carried({ blocks, ids }: NamedBlocks, next: readonly Block[]) {
  const shorter = Math.min(blocks.length, next.length)
  let before = 0
  while (before < shorter && blocks[before] === next[before]) before++
  let after = 0
  while (
    after < shorter - before &&
    blocks[blocks.length - 1 - after] === next[next.length - 1 - after]
  ) {
    after++
  }
  const kept = ids.slice(0, shorter - after)
  const added = Array.from(
    { length: next.length - after - kept.length },
    () => ++lastId,
  )
  return [...kept, ...added, ...ids.slice(ids.length - after)]
}

/** A block keeps its id while it is edited and others come and go around it. */
export function blockIds(editor: FieldEditor): readonly number[] {
  const blocks = blocksOf(editor)
  const named = namedByEditor.get(editor) ?? { blocks: [], ids: [] }
  const ids = carried(named, blocks)
  namedByEditor.set(editor, { blocks, ids })
  return ids
}

/** Undefined once the block is gone. */
export function blockIndex(editor: FieldEditor, id: number) {
  const index = blockIds(editor).indexOf(id)
  return index === -1 ? undefined : index
}

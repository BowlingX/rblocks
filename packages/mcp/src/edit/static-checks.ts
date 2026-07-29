import type { ComponentDescriptor } from '../registry/project-schema.js'
import type { EditOp, RichTextEditStep } from './ops.js'

import { editContentBlocks } from './ops.js'
import { refProblems } from './ref-checks.js'
import { isRefAddress } from './refs.js'

const ROOT = 'root'

export interface OpProblem {
  index: number
  op: string
  message: string
}

function isSlotId(id: string): boolean {
  return id.includes(':')
}

function checkPlacement(
  parent: string,
  index: number,
  op: string,
): OpProblem[] {
  if (parent === ROOT || isSlotId(parent) || isRefAddress(parent)) return []
  return [
    {
      index,
      op,
      message: `"${parent}" is neither \`root\` nor a slot id. Components hold children only in slots, so address one as \`${parent}:<slotName>\` — see describe_component for the slots a type exposes.`,
    },
  ]
}

/** Core seeds only slots the type declares, so an unnamed one would be a silent no-op. */
function checkSeededSlots(
  op: Extract<EditOp, { op: 'add_component' }>,
  index: number,
  descriptor: ComponentDescriptor,
): OpProblem[] {
  if (!Array.isArray(op.seedDefaultSlots)) return []
  const declared = descriptor.slots.map((slot) => slot.name)
  return op.seedDefaultSlots
    .filter((name) => !declared.includes(name))
    .map((name) => ({
      index,
      op: op.op,
      message:
        declared.length > 0
          ? `\`seedDefaultSlots\` names "${name}", which is not a slot of "${op.type}". Its slots are: ${declared.join(', ')}.`
          : `\`seedDefaultSlots\` names "${name}", but "${op.type}" declares no slots.`,
    }))
}

function checkAdd(
  op: Extract<EditOp, { op: 'add_component' }>,
  index: number,
  components: ComponentDescriptor[],
): OpProblem[] {
  const problems = checkPlacement(op.parent, index, op.op)
  const descriptor = components.find((component) => component.type === op.type)
  if (!descriptor) {
    problems.push({
      index,
      op: op.op,
      message: `Unknown component type "${op.type}". Call list_components for the types this project defines.`,
    })
    return problems
  }
  return [...problems, ...checkSeededSlots(op, index, descriptor)]
}

/**
 * A slot belongs to the component that declares it. Detaching one leaves the
 * component with nowhere to put children, and every renderer drops whatever
 * hangs below a slot parented to something that never declared it.
 */
function checkNotSlot(
  nodeId: string,
  index: number,
  op: string,
  verb: string,
): OpProblem[] {
  if (!isSlotId(nodeId)) return []
  return [
    {
      index,
      op,
      message: `"${nodeId}" is a slot, and a slot cannot be ${verb} — it belongs to the component that declares it. Address the node inside it instead.`,
    },
  ]
}

function checkMove(
  op: Extract<EditOp, { op: 'move' }>,
  index: number,
): OpProblem[] {
  // `canDropType` answers `true` for before/after against a slot id — it
  // resolves the parent to the slot's owner, laundering allowedTypes. This is
  // the only gate for that case.
  if (isSlotId(op.target) && op.position !== 'inside') {
    return [
      {
        index,
        op: op.op,
        message: `A slot can only be moved \`inside\`, not \`${op.position}\`. Use a node id as the target to position relative to a sibling.`,
      },
    ]
  }
  if (op.node === ROOT) {
    return [{ index, op: op.op, message: 'The document root cannot be moved.' }]
  }
  return checkNotSlot(op.node, index, op.op, 'moved')
}

function checkDelete(
  op: Extract<EditOp, { op: 'delete' | 'duplicate' }>,
  index: number,
): OpProblem[] {
  const verb = op.op === 'delete' ? 'deleted' : 'duplicated'
  if (op.node !== ROOT) return checkNotSlot(op.node, index, op.op, verb)
  // deleteNode empties `values` before the tree layer throws, and Y.transact
  // does not roll back — the wipe would commit and broadcast.
  return [
    {
      index,
      op: op.op,
      message: `The document root cannot be ${verb}.`,
    },
  ]
}

function editAddressProblem(edit: RichTextEditStep): string | null {
  if (edit.action !== 'append') {
    return edit.index === undefined
      ? `${edit.action} needs \`index\` — the 0-based top-level block position from get_document`
      : null
  }
  if (edit.index !== undefined) {
    return 'append adds at the end of the field and takes no `index` — use insert_after to place content mid-field'
  }
  if (edit.expect !== undefined) {
    return '`expect` guards the block at `index`, which append does not address'
  }
  return null
}

function editContentProblem(edit: RichTextEditStep): string | null {
  if (edit.action === 'delete') {
    return edit.content === undefined
      ? null
      : 'delete removes the block at `index` and takes no content — use replace to swap it'
  }
  if (edit.content === undefined) {
    return `${edit.action} needs \`content\` — one block node, or an array of them`
  }
  for (const block of editContentBlocks(edit)) {
    const type = block['type']
    if (type === 'doc') {
      return "content takes block nodes, not a whole `doc` — pass the doc's `content` array instead"
    }
    if (type === 'text') {
      return 'a bare `text` node cannot sit at the top level — wrap it in a block, e.g. `{"type":"paragraph","content":[…]}`'
    }
  }
  return null
}

function editShapeProblem(edit: RichTextEditStep): string | null {
  return editAddressProblem(edit) ?? editContentProblem(edit)
}

function checkEditRichText(
  op: Extract<EditOp, { op: 'edit_richtext' }>,
  index: number,
): OpProblem[] {
  const problems: OpProblem[] = []
  const occupied = new Map<number, string>()

  op.edits.forEach((edit, position) => {
    const shape = editShapeProblem(edit)
    if (shape) {
      problems.push({
        index,
        op: op.op,
        message: `edits[${position}]: ${shape}`,
      })
    }
    if (
      (edit.action === 'replace' || edit.action === 'delete') &&
      edit.index !== undefined
    ) {
      const prior = occupied.get(edit.index)
      if (prior) {
        problems.push({
          index,
          op: op.op,
          message: `edits[${position}]: index ${edit.index} already has a ${prior} in this op — a block can be replaced or deleted once; use insert_before/insert_after for additional content`,
        })
      } else {
        occupied.set(edit.index, edit.action)
      }
    }
  })
  return problems
}

function overlapsField(patchPath: string, fieldPath: string): boolean {
  return (
    patchPath === fieldPath ||
    patchPath.startsWith(`${fieldPath}.`) ||
    fieldPath.startsWith(`${patchPath}.`)
  )
}

/**
 * Section edits are assembled from the field as it is when the batch starts,
 * so another write to the same field in the same batch would clobber them (or
 * be clobbered) wholesale — refused rather than ordered.
 */
function crossFieldProblems(ops: EditOp[]): OpProblem[] {
  const problems: OpProblem[] = []
  const patches = ops.flatMap((op, index) =>
    op.op === 'set_props'
      ? Object.keys(op.patch).map((path) => ({ index, node: op.node, path }))
      : [],
  )
  const seen = new Map<string, number>()

  ops.forEach((op, index) => {
    if (op.op !== 'edit_richtext') return
    const field = `${op.node} ${op.path}`
    const prior = seen.get(field)
    if (prior === undefined) {
      seen.set(field, index)
    } else {
      problems.push({
        index,
        op: op.op,
        message: `ops[${prior}] already edits "${op.path}" on this node — merge both into one op; its \`edits\` apply together`,
      })
    }
    for (const patch of patches) {
      if (patch.node !== op.node || !overlapsField(patch.path, op.path)) {
        continue
      }
      problems.push({
        index,
        op: op.op,
        message: `ops[${patch.index}] (set_props) also writes "${patch.path}" on this node — a whole-value write and section edits cannot share a batch for the same field; use one or the other`,
      })
    }
  })
  return problems
}

/**
 * Checks that need only the op and the component registry, so they run before
 * any room is opened and before anything is mutated.
 */
export function staticOpProblems(
  ops: EditOp[],
  components: ComponentDescriptor[],
): OpProblem[] {
  const perOp = ops.flatMap((op, index) => {
    switch (op.op) {
      case 'add_component':
        return checkAdd(op, index, components)
      case 'add_symbol_ref':
        return checkPlacement(op.parent, index, op.op)
      case 'move':
        return checkMove(op, index)
      case 'delete':
      case 'duplicate':
        return checkDelete(op, index)
      case 'edit_richtext':
        return checkEditRichText(op, index)
      default:
        return []
    }
  })
  return [...perOp, ...crossFieldProblems(ops), ...refProblems(ops, components)]
}

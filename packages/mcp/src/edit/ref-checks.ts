import { NODE_TYPE_SYMBOL_REF } from '@rblocks/core/cms'

import type { ComponentDescriptor } from '../registry/project-schema.js'
import type { EditOp } from './ops.js'
import type { OpProblem } from './static-checks.js'

import { isRefAddress, parseRefParent } from './refs.js'

interface RefDef {
  index: number
  type: string
  descriptor: ComponentDescriptor | undefined
}

function definitions(
  ops: EditOp[],
  components: ComponentDescriptor[],
): Map<string, RefDef> {
  const defs = new Map<string, RefDef>()

  ops.forEach((op, index) => {
    if (op.op !== 'add_component' || !op.ref || defs.has(op.ref)) return
    defs.set(op.ref, {
      index,
      type: op.type,
      descriptor: components.find((entry) => entry.type === op.type),
    })
  })

  return defs
}

function slotProblem(
  def: RefDef,
  slot: string,
  childType: string,
): string | null {
  // checkAdd reports the unknown type; a second message here would double up.
  const descriptor = def.descriptor
  if (!descriptor) return null

  const declared = descriptor.slots.find((entry) => entry.name === slot)
  if (!declared) {
    const names = descriptor.slots.map((entry) => entry.name).join(', ')
    return names
      ? `"${def.type}" has no slot "${slot}". Its slots are: ${names}.`
      : `"${def.type}" declares no slots, so it cannot hold children.`
  }

  if (declared.allowedTypes.length === 0) return null
  if (declared.allowedTypes.includes(childType)) return null

  return childType === NODE_TYPE_SYMBOL_REF
    ? `Slot "${slot}" of "${def.type}" does not accept symbol references. A slot that restricts its children must list "${NODE_TYPE_SYMBOL_REF}" in allowedTypes.`
    : `"${childType}" is not an allowed child of slot "${slot}" on "${def.type}". Allowed types: ${declared.allowedTypes.join(', ')}.`
}

function parentProblem(
  parent: string,
  index: number,
  childType: string,
  defs: ReadonlyMap<string, RefDef>,
): string | null {
  const parsed = parseRefParent(parent)
  if (!parsed) return null

  if (!parsed.ref) {
    return `"${parent}" names no ref. Write \`@<ref>:<slotName>\`, where \`<ref>\` is the \`ref\` of an earlier add_component in this batch.`
  }
  if (!parsed.slot) {
    return `"${parent}" names a ref but no slot. A component holds children only in slots — address one as \`${parent}:<slotName>\`.`
  }

  const def = defs.get(parsed.ref)
  if (!def) {
    const known = [...defs.keys()].join(', ')
    return known
      ? `No op in this batch defines ref "${parsed.ref}". Refs defined here: ${known}.`
      : `No op in this batch defines ref "${parsed.ref}". Add \`"ref": "${parsed.ref}"\` to the add_component that creates the parent, or address an existing node as \`\${nodeId}:${parsed.slot}\`.`
  }
  if (def.index === index) {
    return `"${parent}" refers to the ref this very op defines. A ref addresses a node an EARLIER op creates.`
  }
  if (def.index > index) {
    return `ref "${parsed.ref}" is defined by ops[${def.index}], which runs after this one. Ops apply in order — move the op that creates the parent ahead of this one.`
  }

  return slotProblem(def, parsed.slot, childType)
}

function duplicateProblem(
  op: EditOp,
  index: number,
  defs: ReadonlyMap<string, RefDef>,
): string | null {
  if (op.op !== 'add_component' || !op.ref) return null
  const def = defs.get(op.ref)
  if (!def || def.index === index) return null
  return `ops[${def.index}] already defines ref "${op.ref}". Each ref names exactly one node — pick another alias.`
}

function nodeFields(op: EditOp): { field: string; value: string }[] {
  switch (op.op) {
    case 'set_props':
    case 'set_node_name':
    case 'edit_richtext':
    case 'delete':
    case 'duplicate':
      return [{ field: 'node', value: op.node }]
    case 'move':
      return [
        { field: 'node', value: op.node },
        { field: 'target', value: op.target },
      ]
    default:
      return []
  }
}

/**
 * Refs resolve to ids only inside the transaction, so everything about them is
 * decided here — from the ops and the registry alone, before any room opens.
 */
export function refProblems(
  ops: EditOp[],
  components: ComponentDescriptor[],
): OpProblem[] {
  const defs = definitions(ops, components)
  const problems: OpProblem[] = []

  ops.forEach((op, index) => {
    const duplicate = duplicateProblem(op, index, defs)
    if (duplicate) problems.push({ index, op: op.op, message: duplicate })

    for (const { field, value } of nodeFields(op)) {
      if (!isRefAddress(value)) continue
      problems.push({
        index,
        op: op.op,
        message: `\`${field}\` takes a node id, and "${value}" is a ref. A ref addresses only the \`parent\` of an add op in the same batch; edit a node this batch creates in a follow-up batch, using the id the result reports under \`created\`.`,
      })
    }

    if (op.op !== 'add_component' && op.op !== 'add_symbol_ref') return
    const childType = op.op === 'add_component' ? op.type : NODE_TYPE_SYMBOL_REF
    const message = parentProblem(op.parent, index, childType, defs)
    if (message) problems.push({ index, op: op.op, message })
  })

  return problems
}

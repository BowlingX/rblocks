import { NODE_TYPE_SYMBOL_REF } from '@rblocks/core/cms'

import type { ComponentDescriptor } from '#registry/project-schema.js'

import type { EditOp, OpProblem } from './ops.js'

import { nodeFields, parseRefParent } from './refs.js'

interface RefDef {
  index: number
  /** Unknown before the batch runs for a duplicate, whose slots are checked then. */
  descriptor: ComponentDescriptor | undefined
}

function definitions(ops: EditOp[], components: ComponentDescriptor[]) {
  const defs = new Map<string, RefDef>()

  ops.forEach((op, index) => {
    if (!('ref' in op) || !op.ref || defs.has(op.ref)) return
    defs.set(op.ref, {
      index,
      descriptor:
        op.op === 'add_component'
          ? components.find((entry) => entry.type === op.type)
          : undefined,
    })
  })

  return defs
}

function slotProblem(
  descriptor: ComponentDescriptor | undefined,
  slot: string,
  childType: string,
) {
  // checkAdd reports the unknown type; a second message here would double up.
  if (!descriptor) return null
  const { type } = descriptor

  const declared = descriptor.slots.find((entry) => entry.name === slot)
  if (!declared) {
    const names = descriptor.slots.map((entry) => entry.name).join(', ')
    return names
      ? `"${type}" has no slot "${slot}". Its slots are: ${names}.`
      : `"${type}" declares no slots, so it cannot hold children.`
  }

  if (declared.allowedTypes.length === 0) return null
  if (declared.allowedTypes.includes(childType)) return null

  return childType === NODE_TYPE_SYMBOL_REF
    ? `Slot "${slot}" of "${type}" does not accept symbol references. A slot that restricts its children must list "${NODE_TYPE_SYMBOL_REF}" in allowedTypes.`
    : `"${childType}" is not an allowed child of slot "${slot}" on "${type}". Allowed types: ${declared.allowedTypes.join(', ')}.`
}

function parentProblem(
  parent: string,
  index: number,
  childType: string,
  defs: ReadonlyMap<string, RefDef>,
) {
  const parsed = parseRefParent(parent)
  if (!parsed) return null

  if (!parsed.ref) {
    return `"${parent}" names no ref. Write \`@<ref>:<slotName>\`, where \`<ref>\` is the \`ref\` of an earlier add_component in this batch.`
  }
  if (!parsed.slot) {
    return `"${parent}" names a ref but no slot. A component holds children only in slots: address one as \`${parent}:<slotName>\`.`
  }

  return (
    orderProblem(parent, parsed.ref, index, defs) ??
    slotProblem(defs.get(parsed.ref)?.descriptor, parsed.slot, childType)
  )
}

function orderProblem(
  value: string,
  ref: string,
  index: number,
  defs: ReadonlyMap<string, RefDef>,
) {
  const def = defs.get(ref)
  if (!def) {
    const known = [...defs.keys()].join(', ')
    return known
      ? `No op in this batch defines ref "${ref}". Refs defined here: ${known}.`
      : `No op in this batch defines ref "${ref}". Add \`"ref": "${ref}"\` to the add_component that creates the node, or address an existing node by its id.`
  }
  if (def.index === index) {
    return `"${value}" refers to the ref this very op defines. A ref addresses a node an EARLIER op creates.`
  }
  if (def.index > index) {
    return `ref "${ref}" is defined by ops[${def.index}], which runs after this one. Ops apply in order: move the op that creates the node first.`
  }
  return null
}

function nodeRefProblem(
  field: string,
  value: string,
  index: number,
  defs: ReadonlyMap<string, RefDef>,
) {
  const parsed = parseRefParent(value)
  if (!parsed) return null
  if (parsed.slot) {
    return `\`${field}\` takes a node, and "${value}" names a slot. Write \`@${parsed.ref}\` for the node itself.`
  }
  return orderProblem(value, parsed.ref, index, defs)
}

function duplicateProblem(
  op: EditOp,
  index: number,
  defs: ReadonlyMap<string, RefDef>,
) {
  if (!('ref' in op) || !op.ref) return null
  const def = defs.get(op.ref)
  if (!def || def.index === index) return null
  return `ops[${def.index}] already defines ref "${op.ref}". Each ref names exactly one node. Pick another alias.`
}

/** Refs resolve to ids only inside the transaction, so everything about them is decided here. */
export function refProblems(ops: EditOp[], components: ComponentDescriptor[]) {
  const defs = definitions(ops, components)
  const problems: OpProblem[] = []

  ops.forEach((op, index) => {
    const duplicate = duplicateProblem(op, index, defs)
    if (duplicate) problems.push({ index, op: op.op, message: duplicate })

    for (const { field, value } of nodeFields(op)) {
      const message = nodeRefProblem(field, value, index, defs)
      if (message) problems.push({ index, op: op.op, message })
    }

    if (op.op !== 'add_component' && op.op !== 'add_symbol_ref') return
    const childType = op.op === 'add_component' ? op.type : NODE_TYPE_SYMBOL_REF
    const message = parentProblem(op.parent, index, childType, defs)
    if (message) problems.push({ index, op: op.op, message })
  })

  return problems
}

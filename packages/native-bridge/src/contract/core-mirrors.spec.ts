import type {
  DocumentTarget as CoreDocumentTarget,
  DocumentTargetStatus,
  WorkspaceKind,
} from '@rblocks/core/app/document-session'
import type {
  OutlineDropTarget as CoreOutlineDropTarget,
  OutlineRow as CoreOutlineRow,
  RelativePosition as CoreRelativePosition,
} from '@rblocks/core/cms/document.js'
import type { ConnectionStatus, SyncStatus } from '@rblocks/core/editor'
import type { AssetFieldValue } from '@rblocks/core/internal/fields/asset/types.js'
import type { NewBlock as CoreNewBlock } from '@rblocks/core/internal/tiptap/blocks/insert-block.js'
import type { LookupOption as CoreLookupOption } from '@rblocks/core/schema'
import type { AwarenessUser } from '@rblocks/core/sync/awareness'
import type {
  HistoryState as CoreHistoryState,
  ToolbarLayoutEntry as CoreToolbarLayoutEntry,
  ToolbarState as CoreToolbarState,
} from '@rblocks/core/tiptap/toolbar-model'

import { LOOKUP_LIMIT_MAX as CORE_LOOKUP_LIMIT_MAX } from '@rblocks/core/cms/lookups'
import { MAX_TABLE_LINES as CORE_MAX_TABLE_LINES } from '@rblocks/core/internal/tiptap/table/index.js'
import { tableCommandSchema as coreTableCommandSchema } from '@rblocks/core/internal/tiptap/table/table-command.js'
import { zodIssuesOf } from '@rblocks/core/schema'
import { toolbarCommandSchema as coreToolbarCommandSchema } from '@rblocks/core/tiptap/toolbar-model'
import {
  DEFAULT_FRAMES,
  editorFrameList,
  MAX_VIEWPORT_WIDTH,
  MIN_VIEWPORT_WIDTH,
  VIEWPORT_PRESET_IDS as CORE_VIEWPORT_PRESET_IDS,
  viewportFrame,
} from '@rblocks/core/viewport'
import { expect, expectTypeOf, it } from 'vitest'
import * as z from 'zod'

import {
  type AssetPlacement,
  type DocumentStatus,
  type DocumentTarget,
  formIssueSchema,
  frameRoleSchema,
  type JsonValue,
  LOOKUP_LIMIT_MAX,
  type LookupOption,
  MAX_FRAME_WIDTH,
  MAX_TABLE_LINES,
  MIN_FRAME_WIDTH,
  type NewBlock,
  type NodeTarget,
  type OutlineRow,
  type RelativePosition,
  type RemoteUser,
  type RouteOpen,
  tableCommandSchema,
  toolbarCommandSchema,
  type ToolbarLayoutEntry,
  type ToolbarState,
  VIEWPORT_PRESET_IDS,
  viewportPresetSchema,
} from '#protocol'

type Frozen<T> = T extends readonly (infer E)[]
  ? readonly Frozen<E>[]
  : T extends object
    ? { readonly [K in keyof T]: Frozen<T[K]> }
    : T

type Mirrors<A, B> = [Frozen<A>] extends [Frozen<B>]
  ? [Frozen<B>] extends [Frozen<A>]
    ? true
    : false
  : false

type UserFields = 'name' | 'color' | 'kind' | 'via'

function strictnessFree(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(strictnessFree)
  if (typeof value !== 'object' || value === null) return value
  return Object.fromEntries(
    Object.entries(value)
      .filter(
        ([key, entry]) => key !== 'additionalProperties' || entry !== false,
      )
      .map(([key, entry]) => [key, strictnessFree(entry)]),
  )
}

function jsonSchemaOf(schema: z.ZodType) {
  return strictnessFree(
    z.toJSONSchema(schema, { io: 'input', metadata: z.registry() }),
  )
}

it('runs the toolbar commands core runs', () => {
  expect(jsonSchemaOf(toolbarCommandSchema)).toEqual(
    jsonSchemaOf(coreToolbarCommandSchema),
  )
})

it('runs the table commands and adds the blocks core does', () => {
  expect(jsonSchemaOf(tableCommandSchema)).toEqual(
    jsonSchemaOf(coreTableCommandSchema),
  )
  expectTypeOf<Mirrors<NewBlock, CoreNewBlock>>().toEqualTypeOf<true>()
  expect(MAX_TABLE_LINES).toBe(CORE_MAX_TABLE_LINES)
})

it('carries the toolbar layout and state', () => {
  expectTypeOf<
    Mirrors<ToolbarLayoutEntry, CoreToolbarLayoutEntry>
  >().toEqualTypeOf<true>()
  expectTypeOf<
    Mirrors<Omit<ToolbarState, 'empty' | 'focused' | 'asset'>, CoreToolbarState>
  >().toEqualTypeOf<true>()
  expectTypeOf<
    Mirrors<DocumentStatus['history'], CoreHistoryState>
  >().toEqualTypeOf<true>()
})

it('carries asset placements as fields store them', () => {
  expectTypeOf<Mirrors<AssetPlacement, AssetFieldValue>>().toEqualTypeOf<true>()
})

it('carries outline rows and drop targets', () => {
  expectTypeOf<
    Mirrors<Omit<OutlineRow, 'label' | 'icon'>, CoreOutlineRow>
  >().toEqualTypeOf<true>()
  expectTypeOf<
    Mirrors<NodeTarget, CoreOutlineDropTarget>
  >().toEqualTypeOf<true>()
  expectTypeOf<
    Mirrors<RelativePosition, CoreRelativePosition>
  >().toEqualTypeOf<true>()
})

it('carries the document status', () => {
  expectTypeOf<
    Mirrors<DocumentTarget, CoreDocumentTarget>
  >().toEqualTypeOf<true>()
  expectTypeOf<
    Mirrors<DocumentStatus['status'], DocumentTargetStatus>
  >().toEqualTypeOf<true>()
  expectTypeOf<
    Mirrors<NonNullable<DocumentStatus['connection']>, ConnectionStatus>
  >().toEqualTypeOf<true>()
  expectTypeOf<
    Mirrors<NonNullable<DocumentStatus['sync']>, SyncStatus>
  >().toEqualTypeOf<true>()
})

it('opens the trees core opens', () => {
  expectTypeOf<
    Mirrors<RouteOpen['kind'], WorkspaceKind>
  >().toEqualTypeOf<true>()
})

it('carries remote users and lookup options', () => {
  expectTypeOf<
    Mirrors<Pick<RemoteUser, UserFields>, Pick<AwarenessUser, UserFields>>
  >().toEqualTypeOf<true>()
  expectTypeOf<
    Mirrors<LookupOption, CoreLookupOption<JsonValue>>
  >().toEqualTypeOf<true>()
})

it('caps lookup searches as core does', () => {
  expect(LOOKUP_LIMIT_MAX).toBe(CORE_LOOKUP_LIMIT_MAX)
})

it('carries the form issues core reports', () => {
  const schema = z.object({
    title: z.string().min(1),
    cta: z.union([
      z.object({ kind: z.literal('page'), id: z.uuid() }),
      z.object({ kind: z.literal('external'), href: z.url() }),
    ]),
  })
  const issues = zodIssuesOf(schema, {
    title: '',
    cta: { kind: 'external', href: 'nope' },
  })
  expect(issues.length).toBeGreaterThan(1)
  for (const issue of issues) expect(formIssueSchema.parse(issue)).toBeTruthy()
})

it('lays out the frames core renders', () => {
  expect(VIEWPORT_PRESET_IDS).toEqual(CORE_VIEWPORT_PRESET_IDS)
  for (const id of CORE_VIEWPORT_PRESET_IDS) {
    expect(viewportPresetSchema.parse(viewportFrame(id))).toEqual(
      viewportFrame(id),
    )
  }
  for (const { role } of editorFrameList(DEFAULT_FRAMES)) {
    expect(frameRoleSchema.parse(role)).toBe(role)
  }
  expect([MIN_FRAME_WIDTH, MAX_FRAME_WIDTH]).toEqual([
    MIN_VIEWPORT_WIDTH,
    MAX_VIEWPORT_WIDTH,
  ])
})

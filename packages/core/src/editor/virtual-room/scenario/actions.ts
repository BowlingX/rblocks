import type { InputPropsForType, SchemaRegistry } from '#cms'
import type { ProseMirrorJSON } from '#schema'
import type { RevealAlign } from '#ui/canvas'

export type NodeRef = string

export interface WaitAction {
  type: 'wait'
  ms: number
}

export interface WaitForAction {
  type: 'waitFor'
  ref: NodeRef
  /** Give up after this long; without it the track waits until the ref exists. */
  timeoutMs?: number
}

export interface AddAction {
  type: 'add'
  parent: NodeRef
  component: string
  props?: Record<string, unknown>
  name?: string
  as?: string
}

export interface PropsAction {
  type: 'props'
  node: NodeRef
  values: Record<string, unknown>
}

export interface TypeAction {
  type: 'type'
  node: NodeRef
  path: string
  text: string
  seed?: ProseMirrorJSON
  cps?: number
  jitter?: number
}

export interface NameAction {
  type: 'name'
  node: NodeRef
  name: string
}

export interface PointerAction {
  type: 'pointer'
  to: NodeRef | { x: number; y: number }
  durationMs?: number
}

export interface PointerAwayAction {
  type: 'pointerAway'
}

export interface RevealAction {
  type: 'reveal'
  node: NodeRef
  /** `'start'` zooms to the node (at most 100%) with its top in view, `'width'` fits its width the same way; `'nearest'` (the default) only pans, which a playhead cannot take back. */
  align?: RevealAlign
}

export interface FitAction {
  type: 'fit'
}

export interface SelectAction {
  type: 'select'
  /** Null clears the selection. */
  node: NodeRef | null
}

export interface ToggleAction {
  type: 'toggle'
  /** Runs with true when the action plays, and with false when a playhead takes it back. */
  onChange: (on: boolean) => void
}

export type ScenarioAction =
  | WaitAction
  | WaitForAction
  | AddAction
  | PropsAction
  | TypeAction
  | NameAction
  | PointerAction
  | PointerAwayAction
  | RevealAction
  | FitAction
  | SelectAction
  | ToggleAction

type ComponentTypeOf<TRegistry extends SchemaRegistry> = keyof TRegistry &
  string

type PartialInputProps<
  TRegistry extends SchemaRegistry,
  TType extends ComponentTypeOf<TRegistry>,
> = Partial<InputPropsForType<TRegistry, TType>>

type RichTextPathOf<
  TRegistry extends SchemaRegistry,
  TType extends ComponentTypeOf<TRegistry>,
> =
  TType extends ComponentTypeOf<TRegistry>
    ? {
        [
          K in keyof InputPropsForType<TRegistry, TType>
        ]-?: ProseMirrorJSON extends InputPropsForType<TRegistry, TType>[K]
          ? K & string
          : never
      }[keyof InputPropsForType<TRegistry, TType>]
    : never

/**
 * Registry-bound action builders — `scenarioActs<typeof mySchemas>()` —
 * validating component types, props and richtext paths at compile time.
 * `add` infers the component; `props`/`type` take it as a type argument.
 */
export function scenarioActs<TRegistry extends SchemaRegistry>() {
  return {
    wait: (ms: number): ScenarioAction => ({ type: 'wait', ms }),

    waitFor: (input: Omit<WaitForAction, 'type'>): ScenarioAction => ({
      type: 'waitFor',
      ...input,
    }),

    add: <TType extends ComponentTypeOf<TRegistry>>(input: {
      parent: NodeRef
      component: TType
      props?: PartialInputProps<TRegistry, TType>
      name?: string
      as?: string
    }): ScenarioAction => ({
      type: 'add',
      ...input,
      props: input.props as AddAction['props'],
    }),

    props: <
      TType extends ComponentTypeOf<TRegistry> = ComponentTypeOf<TRegistry>,
    >(input: {
      node: NodeRef
      values: PartialInputProps<TRegistry, TType>
    }): ScenarioAction => ({
      type: 'props',
      node: input.node,
      values: input.values as PropsAction['values'],
    }),

    type: <
      TType extends ComponentTypeOf<TRegistry> = ComponentTypeOf<TRegistry>,
    >(input: {
      node: NodeRef
      path: RichTextPathOf<TRegistry, TType>
      text: string
      seed?: ProseMirrorJSON
      cps?: number
      jitter?: number
    }): ScenarioAction => ({
      type: 'type',
      ...input,
      path: input.path as TypeAction['path'],
    }),

    name: (input: Omit<NameAction, 'type'>): ScenarioAction => ({
      type: 'name',
      ...input,
    }),

    pointer: (input: Omit<PointerAction, 'type'>): ScenarioAction => ({
      type: 'pointer',
      ...input,
    }),

    pointerAway: (): ScenarioAction => ({ type: 'pointerAway' }),

    reveal: (input: Omit<RevealAction, 'type'>): ScenarioAction => ({
      type: 'reveal',
      ...input,
    }),

    fit: (): ScenarioAction => ({ type: 'fit' }),

    select: (input: Omit<SelectAction, 'type'>): ScenarioAction => ({
      type: 'select',
      ...input,
    }),

    toggle: (onChange: ToggleAction['onChange']): ScenarioAction => ({
      type: 'toggle',
      onChange,
    }),
  }
}

export type ScenarioActs<TRegistry extends SchemaRegistry> = ReturnType<
  typeof scenarioActs<TRegistry>
>

export type ScenarioScript = Generator<ScenarioAction, void, void>

export interface ScenarioTrack {
  participant: string
  script: () => ScenarioScript
}

export interface ScenarioDefinition {
  tracks: ScenarioTrack[]
}

export interface ScenarioActionEvent {
  participant: string
  action: ScenarioAction
}

export interface ScenarioActionErrorEvent extends ScenarioActionEvent {
  error: unknown
}

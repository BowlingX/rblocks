'use client'

import {
  type ReactNode,
  createContext,
  use,
  useLayoutEffect,
  useState,
} from 'react'

import { createStore, type StoreApi, useStore } from 'zustand'
import { useShallow } from 'zustand/shallow'

import type { FieldInfo } from '#ui/form/field'

import { ownValue } from '#utils/own-value.js'

/** Info lines by field path, segments joined by dots. */
export type FieldInfos = Readonly<Record<string, FieldInfo>>

const NO_INFOS: FieldInfos = {}

const FieldInfoContext = createContext<StoreApi<FieldInfos>>(
  createStore(() => NO_INFOS),
)

/** Hands each field its info through a store, so a change renders only the field it belongs to. */
export function FieldInfoProvider({
  infos = NO_INFOS,
  children,
}: {
  infos?: FieldInfos
  children: ReactNode
}) {
  const [store] = useState(() => createStore(() => infos))
  useLayoutEffect(() => store.setState(infos, true), [store, infos])
  return <FieldInfoContext value={store}>{children}</FieldInfoContext>
}

export function useFieldInfo(fieldPath: string): FieldInfo | undefined {
  return useStore(
    use(FieldInfoContext),
    useShallow((infos) => ownValue(infos, fieldPath)),
  )
}

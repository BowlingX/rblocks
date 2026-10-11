'use client'

import { useMatch } from 'react-router'

const CMS_PATH = '/cms'
export const COLLECTIONS_PATH = `${CMS_PATH}/collections`

export function collectionPath(collection?: string, itemId?: string) {
  const segments = [collection, itemId].filter(
    (segment) => segment !== undefined,
  )
  return [
    COLLECTIONS_PATH,
    ...segments.map((segment) => encodeURIComponent(segment)),
  ].join('/')
}

export function useIsCmsRoute() {
  return useMatch(`${CMS_PATH}/*`) !== null
}

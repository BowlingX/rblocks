import { z } from 'zod'

const UUID = z.uuid()

/** The lookups declare `UUID!`, so a malformed id is left out here and refused by name in the room. */
export function uuidsOnly(ids: Iterable<string>) {
  return [...ids].filter((id) => UUID.safeParse(id).success)
}

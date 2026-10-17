import type { SeedActor } from '#db.js'

export type ActorAt = (index: number) => SeedActor

/** Spreads writes over the team; every tenth write of a consenting user goes through the MCP connector. */
export function rotation(
  team: readonly SeedActor[],
  mcp: { clientId: string; consenting: ReadonlySet<string> },
): ActorAt {
  return (index) => {
    const actor = team[index % team.length]!
    const viaMcp = index % 10 === 0 && mcp.consenting.has(actor.userId)
    return viaMcp ? { ...actor, clientId: mcp.clientId } : actor
  }
}

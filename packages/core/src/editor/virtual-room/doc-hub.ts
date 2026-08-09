import * as Y from 'yjs'

export class VirtualOrigin {
  constructor(readonly participantId: string) {}
}

const BRIDGE_ORIGIN = Symbol('rblocks/virtual-room/bridge')

export interface DocHub {
  connect: (mirror: Y.Doc, origin: VirtualOrigin) => () => void
  detach: () => void
}

export function createDocHub(hub: Y.Doc): DocHub {
  const spokes = new Map<
    VirtualOrigin,
    { mirror: Y.Doc; disconnect: () => void }
  >()

  const onHubUpdate = (update: Uint8Array, origin: unknown) => {
    for (const [spokeOrigin, spoke] of spokes) {
      if (origin === spokeOrigin) continue
      Y.applyUpdate(spoke.mirror, update, BRIDGE_ORIGIN)
    }
  }
  hub.on('update', onHubUpdate)

  return {
    connect(mirror, origin) {
      Y.applyUpdate(
        mirror,
        Y.encodeStateAsUpdate(hub, Y.encodeStateVector(mirror)),
        BRIDGE_ORIGIN,
      )
      Y.applyUpdate(
        hub,
        Y.encodeStateAsUpdate(mirror, Y.encodeStateVector(hub)),
        origin,
      )
      const onMirrorUpdate = (update: Uint8Array, mirrorOrigin: unknown) => {
        if (mirrorOrigin === BRIDGE_ORIGIN) return
        Y.applyUpdate(hub, update, origin)
      }
      mirror.on('update', onMirrorUpdate)
      const disconnect = () => {
        mirror.off('update', onMirrorUpdate)
        spokes.delete(origin)
      }
      spokes.set(origin, { mirror, disconnect })
      return disconnect
    },
    detach() {
      hub.off('update', onHubUpdate)
      for (const spoke of spokes.values()) spoke.disconnect()
    },
  }
}

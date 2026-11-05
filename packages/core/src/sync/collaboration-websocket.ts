import {
  type HocuspocusProvider,
  HocuspocusProviderWebsocket,
  MessageType,
  type onCloseParameters,
} from '@hocuspocus/provider'
import * as decoding from 'lib0/decoding'

const PERMISSION_DENIED = 1

function frameOf(data: Uint8Array) {
  try {
    const decoder = decoding.createDecoder(data)
    const name = decoding.readVarString(decoder)
    const type = decoding.readVarUint(decoder)
    const denied =
      type === MessageType.Auth &&
      decoding.readVarUint(decoder) === PERMISSION_DENIED
    return { name, type, denied }
  } catch {
    return null
  }
}

export class CollaborationWebsocket extends HocuspocusProviderWebsocket {
  private readonly announced = new Set<string>()
  private readonly leaving = new Map<string, HocuspocusProvider | null>()

  override attach(provider: HocuspocusProvider) {
    const name = provider.effectiveName
    if (this.leaving.has(name)) this.leaving.set(name, provider)
    else super.attach(provider)
  }

  override detach(provider: HocuspocusProvider) {
    const name = provider.effectiveName
    if (this.leaving.get(name) === provider) this.leaving.set(name, null)
    if (this.configuration.providerMap.get(name) === provider) {
      super.detach(provider)
    }
  }

  override send(message: Uint8Array) {
    const frame = frameOf(message)
    if (frame?.type === MessageType.Auth) this.announced.add(frame.name)
    if (frame?.type === MessageType.CLOSE) {
      if (!this.announced.delete(frame.name)) return
      this.leaving.set(frame.name, null)
    }
    super.send(message)
  }

  override onMessage(event: MessageEvent) {
    super.onMessage(event)
    const frame = frameOf(new Uint8Array(event.data))
    if (frame?.type !== MessageType.CLOSE && !frame?.denied) return
    this.announced.delete(frame.name)
    const next = this.leaving.get(frame.name)
    this.leaving.delete(frame.name)
    if (next) super.attach(next)
  }

  override onClose(parameters: onCloseParameters) {
    super.onClose(parameters)
    this.announced.clear()
    for (const [name, provider] of this.leaving) {
      if (provider) this.configuration.providerMap.set(name, provider)
    }
    this.leaving.clear()
  }
}

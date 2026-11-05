import {
  type HocuspocusProvider,
  HocuspocusProviderWebsocket,
  MessageType,
  type onCloseParameters,
  type onOutgoingMessageParameters,
} from '@hocuspocus/provider'

export class CollaborationWebsocket extends HocuspocusProviderWebsocket {
  private readonly announced = new Set<string>()
  private readonly watched = new WeakSet<HocuspocusProvider>()

  override attach(provider: HocuspocusProvider) {
    this.watch(provider)
    super.attach(provider)
  }

  override detach(provider: HocuspocusProvider) {
    const name = provider.effectiveName
    if (this.configuration.providerMap.get(name) !== provider) return
    if (this.announced.delete(name)) super.detach(provider)
    else this.configuration.providerMap.delete(name)
  }

  override onClose(parameters: onCloseParameters) {
    this.announced.clear()
    super.onClose(parameters)
  }

  override send(message: unknown) {
    if (this.isOpen()) super.send(message)
  }

  private isOpen() {
    return this.webSocket?.readyState === WebSocket.OPEN
  }

  private watch(provider: HocuspocusProvider) {
    if (this.watched.has(provider)) return
    this.watched.add(provider)
    provider.on(
      'outgoingMessage',
      ({ message }: onOutgoingMessageParameters) => {
        if (message.type === MessageType.Auth && this.isOpen()) {
          this.announced.add(provider.effectiveName)
        }
      },
    )
    const forget = () => this.announced.delete(provider.effectiveName)
    provider.on('authenticationFailed', forget)
    provider.on('close', forget)
  }
}

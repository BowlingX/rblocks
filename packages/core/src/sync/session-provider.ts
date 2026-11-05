import {
  HocuspocusProvider,
  type HocuspocusProviderConfiguration,
} from '@hocuspocus/provider'

export class SessionProvider extends HocuspocusProvider {
  private opening: Promise<void> | null = null

  constructor(configuration: HocuspocusProviderConfiguration) {
    super({ ...configuration, sessionAwareness: true })
  }

  override attach() {
    if (!this.isAttached) this.sessionId = Math.random().toString(36).slice(2)
    super.attach()
  }

  override onOpen(event: Event) {
    this.opening ??= super.onOpen(event).finally(() => {
      this.opening = null
    })
    return this.opening
  }
}

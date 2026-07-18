import {
  type HocuspocusProvider,
  HocuspocusProviderWebsocket,
} from '@hocuspocus/provider'

export class CollaborationWebsocket extends HocuspocusProviderWebsocket {
  override detach(provider: HocuspocusProvider) {
    const owner = this.configuration.providerMap.get(provider.effectiveName)
    if (owner === provider) super.detach(provider)
  }
}

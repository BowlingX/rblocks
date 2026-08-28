import * as sdk from '@modelcontextprotocol/ext-apps'
import { describe, expect, it } from 'vitest'

import { UI_METHODS, UI_PROTOCOL_VERSION } from './protocol.js'

describe('protocol', () => {
  it('matches the SDK the framed app speaks', () => {
    expect(UI_PROTOCOL_VERSION).toBe(sdk.LATEST_PROTOCOL_VERSION)
    expect(UI_METHODS).toMatchObject({
      initialize: sdk.INITIALIZE_METHOD,
      initialized: sdk.INITIALIZED_METHOD,
      toolResult: sdk.TOOL_RESULT_METHOD,
      sizeChanged: sdk.SIZE_CHANGED_METHOD,
      hostContextChanged: sdk.HOST_CONTEXT_CHANGED_METHOD,
      requestDisplayMode: sdk.REQUEST_DISPLAY_MODE_METHOD,
      openLink: sdk.OPEN_LINK_METHOD,
      teardown: sdk.RESOURCE_TEARDOWN_METHOD,
    })
  })
})

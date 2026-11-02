/** The public OAuth client every instance provisions for the native rblocks editor. */
export const NATIVE_APP_CLIENT_ID = 'dev.rblocks.editor'

/** Where the native editor receives its authorization code; `ASWebAuthenticationSession` catches the scheme itself. */
export const NATIVE_APP_REDIRECT_URI = 'dev.rblocks.editor:/oauth/callback'

/** better-auth route the native editor posts its access token to for a single-use handoff code. */
export const NATIVE_HANDOFF_MINT_PATH = '/native-handoff/mint'

/** better-auth route the web view opens with that code; it sets the session cookie and redirects into the site. */
export const NATIVE_HANDOFF_REDEEM_PATH = '/native-handoff/redeem'

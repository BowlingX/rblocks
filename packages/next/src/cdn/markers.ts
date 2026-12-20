import { PREVIEW_COOKIE_PREFIX } from '../preview/cookie.js'

/** Header on responses whose Next.js cache tags are all in `Cache-Tag`; the CDN stores no site response without it. */
export const CDN_MARKER = 'x-rblocks-cdn'
export const CDN_MARKER_VALUE = 'tagged'
/** Cookies of requests that must always reach the site: Next.js draft mode and rblocks preview sessions. */
export const PREVIEW_COOKIES = ['__prerender_bypass', PREVIEW_COOKIE_PREFIX]

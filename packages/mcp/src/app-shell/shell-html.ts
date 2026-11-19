import packageJson from '../../package.json' with { type: 'json' }
import { UI_METHODS, UI_PROTOCOL_VERSION } from './protocol.js'
import { RELAY_SOURCE, type RelayConfig, installRelay } from './relay.js'

export interface ShellConfig {
  appUrl: string
  appOrigin: string
  /** How long the framed app may take to speak before the shell falls back to a link card. */
  watchdogMs?: number
}

export const DEFAULT_WATCHDOG_MS = 15_000

const STYLE = [
  'html,body{margin:0;background:transparent}',
  'iframe{position:fixed;inset:0;display:block;border:0;width:100%;height:100%}',
  '.card{font-family:var(--font-sans,system-ui,sans-serif);color:var(--color-text-primary,#111);padding:16px;display:grid;gap:8px}',
  '.title{margin:0;font-weight:600}',
  '.hint{margin:0;color:var(--color-text-secondary,#666);font-size:.875em}',
  '.open{justify-self:start;font:inherit;padding:6px 12px;border-radius:var(--border-radius-md,6px);border:1px solid var(--color-border-primary,#ccc);background:var(--color-background-secondary,#f4f4f4);color:inherit;cursor:pointer}',
].join('')

function relayConfig(config: ShellConfig): RelayConfig {
  return {
    appUrl: config.appUrl,
    appOrigin: config.appOrigin,
    watchdogMs: config.watchdogMs ?? DEFAULT_WATCHDOG_MS,
    methods: UI_METHODS,
    protocolVersion: UI_PROTOCOL_VERSION,
    version: packageJson.version,
  }
}

/** `<` never reaches the document raw, so the options cannot close the script tag. */
function scriptJson(value: unknown) {
  return JSON.stringify(value).replaceAll('<', '\\u003c')
}

export function previewShellScript(config: ShellConfig) {
  return `{${RELAY_SOURCE}\n${installRelay.name}({ self: window, parent: window.parent, document }, ${scriptJson(relayConfig(config))})}`
}

export function previewShellHtml(config: ShellConfig) {
  return [
    '<!DOCTYPE html>',
    '<html><head><meta charset="utf-8"><meta name="color-scheme" content="light dark">',
    `<style>${STYLE}</style></head><body>`,
    `<script>${previewShellScript(config)}</script>`,
    '</body></html>',
  ].join('')
}

export function whenSrcdocCommitted(
  iframe: HTMLIFrameElement,
  callback: () => void,
  signal: AbortSignal,
) {
  const run = () => {
    if (iframe.contentDocument?.URL === 'about:srcdoc') callback()
  }
  run()
  iframe.addEventListener('load', run, { signal })
}

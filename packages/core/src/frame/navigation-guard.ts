export function guardNavigation(
  navigation: Navigation,
  shouldBlock: (event: NavigateEvent) => boolean,
  onBlocked: () => void,
) {
  const controller = new AbortController()
  navigation.addEventListener(
    'navigate',
    (event) => {
      if (!event.cancelable || !shouldBlock(event)) return
      event.preventDefault()
      // History syncing (Next's app router) fires navigate events from inside
      // a React commit, where scheduling state updates is not allowed.
      queueMicrotask(onBlocked)
    },
    { signal: controller.signal },
  )
  return () => controller.abort()
}

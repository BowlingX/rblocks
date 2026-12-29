/** Lifts the execution limit for subscriptions; Grafast counts it from the start of a subscription, so every event after it would fail. */
export const SubscriptionTimeoutPlugin: GraphileConfig.Plugin = {
  name: 'SubscriptionTimeoutPlugin',
  grafast: {
    middleware: {
      subscribe(next, { args }) {
        const preset = args.resolvedPreset
        if (preset) {
          const timeouts = { ...preset.grafast?.timeouts, execution: undefined }
          args.resolvedPreset = {
            ...preset,
            grafast: { ...preset.grafast, timeouts },
          }
        }
        return next()
      },
    },
  },
}

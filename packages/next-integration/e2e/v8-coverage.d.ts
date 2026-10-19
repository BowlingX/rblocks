declare module '@bcoe/v8-coverage' {
  export function mergeProcessCovs<S extends { url: string }>(
    processCovs: { result: S[] }[],
  ): { result: S[] }
}

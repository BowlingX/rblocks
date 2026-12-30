export const classOrEmpty = (className: string | undefined) =>
  className ? { HTMLAttributes: { class: className } } : {}

type RichTextFieldModule =
  typeof import('#ui/form/json-form/theme/fields/richtext-field/richtext-field.jsx')

let loaded: RichTextFieldModule | undefined
let loading: Promise<RichTextFieldModule> | undefined

export function loadRichTextField() {
  loading ??=
    import('#ui/form/json-form/theme/fields/richtext-field/richtext-field.jsx').then(
      (module) => {
        loaded = module
        return module
      },
    )
  return loading
}

/** The richtext field once loaded, so a form can render it without a placeholder. */
export function loadedRichTextField() {
  return loaded?.RichTextField
}

/** Starts loading the richtext field, so a form that shows one later renders it without a placeholder. */
export function preloadRichTextField() {
  void loadRichTextField()
}

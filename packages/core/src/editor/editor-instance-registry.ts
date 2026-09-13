const instanceStack: string[] = []
let interactedInstanceId: string | null = null

export function isEditorInstanceActive(id: string | null) {
  if (id === null) return true
  return id === (interactedInstanceId ?? instanceStack.at(-1))
}

function handleActivation(event: Event) {
  const target = event.target
  if (!(target instanceof Element)) return
  const id = target.closest<HTMLElement>('[data-editor-instance]')?.dataset[
    'editorInstance'
  ]
  if (id) interactedInstanceId = id
}

export function registerInstance(id: string) {
  if (instanceStack.length === 0) {
    window.addEventListener('pointerdown', handleActivation, { capture: true })
    window.addEventListener('focusin', handleActivation, { capture: true })
  }
  instanceStack.push(id)
  return () => {
    const index = instanceStack.lastIndexOf(id)
    if (index !== -1) instanceStack.splice(index, 1)
    if (interactedInstanceId === id) interactedInstanceId = null
    if (instanceStack.length === 0) {
      window.removeEventListener('pointerdown', handleActivation, {
        capture: true,
      })
      window.removeEventListener('focusin', handleActivation, {
        capture: true,
      })
    }
  }
}

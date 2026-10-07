export function applyColorScheme(
  root: HTMLElement,
  { dark, colorScheme }: { dark: boolean; colorScheme: string },
) {
  root.classList.toggle('dark', dark)
  root.classList.toggle('light', !dark)
  root.style.colorScheme = dark ? 'dark' : 'light'
  if (colorScheme === 'default') {
    delete root.dataset['colorScheme']
  } else {
    root.dataset['colorScheme'] = colorScheme
  }
}

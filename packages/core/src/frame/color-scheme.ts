export function applyColorScheme(root: HTMLElement, dark: boolean) {
  root.classList.toggle('dark', dark)
  root.classList.toggle('light', !dark)
  root.style.colorScheme = dark ? 'dark' : 'light'
}

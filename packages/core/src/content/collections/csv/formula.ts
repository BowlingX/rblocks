const FORMULA_START = /^'*\s*[=+\-@\t\r]/u

/** Spreadsheets run a cell that starts like a formula; one leading `'` keeps it text and the import strips it again. */
export function escapeFormula(cell: string) {
  const numeric = cell.trim() !== '' && Number.isFinite(Number(cell))
  return !numeric && FORMULA_START.test(cell) ? `'${cell}` : cell
}

export function unescapeFormula(cell: string) {
  return cell.startsWith("'") && FORMULA_START.test(cell) ? cell.slice(1) : cell
}

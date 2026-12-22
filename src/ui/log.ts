// Messages brefs affichés pendant la partie.
import { $ } from './dom.ts'

const MAX = 5
const LIFETIME = 6000

export function say(text: string, bad = false) {
  const log = $('#log'), p = document.createElement('p')
  p.textContent = text
  if (bad) p.className = 'bad'
  log.append(p)
  while (log.children.length > MAX) log.firstChild!.remove()
  setTimeout(() => p.remove(), LIFETIME)
}

export const clearLog = () => $('#log').replaceChildren()

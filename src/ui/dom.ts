// Petits outils pour le DOM et la mise en forme.
export const $ = <E extends HTMLElement>(selector: string) => document.querySelector(selector) as E

export function el(html: string) {
  const t = document.createElement('template')
  t.innerHTML = html.trim()
  return t.content.firstElementChild as HTMLElement
}

export const fmt = (n: number) => Math.round(n).toLocaleString('fr-FR')

export function duration(seconds: number) {
  const s = Math.floor(seconds)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

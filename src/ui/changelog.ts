// Version du jeu, dépôt et nouveautés : ces dernières viennent des releases GitHub, à l'ouverture seulement.
import { version } from '../../package.json'
import { openDialog } from './dialogs.ts'
import { $, el } from './dom.ts'

const REPO = 'Natolive/bos-wars-v2'
const PAGE = `https://github.com/${REPO}/releases`

interface Release { tag_name: string; published_at: string; body: string | null; draft: boolean }

export function bindChangelog() {
  const button = $('#version')
  button.textContent = `Version ${version}, nouveautés`
  button.onclick = () => {
    openDialog(`<h2>Nouveautés</h2><div class="changelog" aria-live="polite">Chargement…</div>
      <p><a href="${PAGE}" target="_blank" rel="noopener">Toutes les versions sur GitHub</a></p>`, [{ label: 'Fermer', run: () => {}, main: true }])
    void fill($('.changelog'))
  }
}

async function fill(box: HTMLElement) {
  try {
    const answer = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=10`, { signal: AbortSignal.timeout(8000) })
    if (!answer.ok) throw new Error(String(answer.status))
    const releases: Release[] = await answer.json()
    box.replaceChildren(...releases.filter(r => !r.draft).flatMap(show))
    if (!box.childElementCount) box.textContent = 'Aucune version publiée pour l’instant.'
  } catch { box.textContent = 'Impossible de joindre GitHub. Les nouveautés restent lisibles avec le lien ci-dessous.' }
}

/** Texte venu de l'extérieur : jamais interprété comme du HTML. Seules les puces sont reprises. */
function show(r: Release) {
  const title = el('<h3></h3>'), date = el('<time></time>'), list = el('<ul></ul>')
  title.textContent = `Version ${r.tag_name.replace(/^v/, '')}`
  date.textContent = new Date(r.published_at).toLocaleDateString('fr-FR', { dateStyle: 'long' })
  for (const [, note] of (r.body ?? '').matchAll(/^[-*] (.+)$/gm)) {
    const item = el('<li></li>')
    item.textContent = note
    list.append(item)
  }
  return [title, date, list]
}

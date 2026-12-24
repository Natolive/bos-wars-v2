// Convertit les sons de Bos Wars 2.8 en public/sounds/*.mp3 et src/data/sounds.json (quel son pour quel type, à quel moment).
// Usage : npm run sounds -- /chemin/vers/boswars-2.8-src   (demande ffmpeg)
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { DEFS } from '../src/data/units.ts'

const root = process.argv[2]
if (!root) throw new Error('Usage: npm run sounds -- <boswars-2.8-src>')
const out = new URL('../public/sounds/', import.meta.url).pathname.replaceAll('%20', ' ')
const MAX_SECONDS = 3, LOUDEST = -15 // durée et volume moyen (dB) maximaux

const files = {} // nom de son du jeu -> fichier
const scan = (text, dir) => {
  for (const [, name, local, path] of text.matchAll(/^(?:\w+ = )?MakeSound\("([^"]+)",\s*(GetCurrentLuaPath\(\)\s*\.\.\s*)?"([^"]+)"/gm))
    files[name] = local ? join(dir, path) : [join(root, path), join(root, 'sounds', path)].find(f => existsSync(f) || existsSync(f + '.gz'))
}
scan(readFileSync(join(root, 'scripts/sound.lua'), 'utf8'), root)

const types = {}
for (const dir of readdirSync(join(root, 'units')).map(d => join(root, 'units', d))) for (const f of readdirSync(dir).filter(f => f.endsWith('.lua'))) {
  const text = readFileSync(join(dir, f), 'utf8')
  scan(text, dir)
  for (const block of text.split('DefineUnitType(').slice(1)) {
    const type = block.match(/^"unit-([^"]+)"/)?.[1]
    if (!DEFS[type] || DEFS[type].kind === 'neutral') continue
    const s = types[type] = {}
    for (const [, moment, name] of (block.match(/Sounds = \{([^}]*)\}/)?.[1] ?? '').matchAll(/^\s*"(\w+)",\s*"([^"]+)"/gm)) s[moment] = name
    const during = action => text.match(new RegExp(`\\b${action} = \\{[^}]*?"sound ([^"]+)"`))?.[1]
    const attack = during('Attack'), work = DEFS[type].heals ? attack : during('Harvest')
    if (work) s.work = work
    else if (attack) s.attack = attack
  }
}
// Oublis de l'original, comblés avec ses propres sons.
types.biggunturret = { ...types.gturret, ...types.biggunturret }
types.heli = { selected: types.chopper.selected, acknowledge: types.chopper.acknowledge, ...types.heli }
types.cam.selected = 'camera-selected'

const table = { ...types, common: { click: 'click', grenade: 'grenade-impact', impact: 'rocket-impact', collapse: 'vault-dead' } }
rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
const temp = mkdtempSync(join(tmpdir(), 'sons-')), done = {} // empreinte -> nom, pour ne garder qu'un exemplaire des doublons
for (const moments of Object.values(table)) for (const [moment, name] of Object.entries(moments)) {
  const path = files[name]
  if (!path) throw new Error(`Son introuvable : ${name}`)
  const data = existsSync(path) ? readFileSync(path) : gunzipSync(readFileSync(path + '.gz'))
  const hash = createHash('md5').update(data).digest('hex')
  if (!done[hash]) {
    const wav = join(temp, 'son.wav')
    writeFileSync(wav, data)
    const mean = Number(spawnSync('ffmpeg', ['-i', wav, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr.match(/mean_volume: (\S+)/)?.[1] ?? 0)
    // Silence final coupé, puis fondu de sortie (posé en retournant le son).
    const trim = `atrim=0:${MAX_SECONDS},areverse,silenceremove=start_periods=1:start_threshold=-50dB,afade=d=0.04,areverse,volume=${Math.min(0, LOUDEST - mean)}dB`
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav, '-af', name === 'click' ? 'anull' : trim, '-ac', '1', '-ar', '22050', '-b:a', '56k', '-map_metadata', '-1', join(out, name + '.mp3')])
    done[hash] = name
  }
  moments[moment] = done[hash]
}
rmSync(temp, { recursive: true })
writeFileSync(new URL('../src/data/sounds.json', import.meta.url), JSON.stringify(table, null, 1) + '\n')
console.log(`${Object.keys(done).length} sons, ${Object.keys(types).length} types`)

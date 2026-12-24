import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { test } from 'node:test'
import sounds from '../src/data/sounds.json' with { type: 'json' }
import { DEFS } from '../src/data/units.ts'

test('chaque type a ses sons, et chaque son son fichier', () => {
  const table: Record<string, Record<string, string>> = sounds
  const files = new Set(readdirSync(new URL('../public/sounds', import.meta.url)))
  const used = new Set(Object.values(table).flatMap(m => Object.values(m)).map(n => `${n}.mp3`))
  assert.deepEqual([...used].sort(), [...files].sort())
  for (const [type, def] of Object.entries(DEFS)) {
    if (def.kind === 'neutral') continue
    assert.ok(table[type]?.selected, `${type} : sélection`)
    if (def.kind !== 'building') assert.ok(table[type].acknowledge, `${type} : ordre`)
    if (def.range && def.missile !== 'bomb') assert.ok(table[type].attack, `${type} : tir`)
    if (def.worker || def.heals) assert.ok(table[type].work, `${type} : travail`)
  }
})

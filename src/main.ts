import { startLoop } from './game/loop.ts'
import { advance, startDemo } from './game/match.ts'
import { camera, game, renderer, selection } from './game/state.ts'
import { bindKeyboard } from './input/keyboard.ts'
import { bindPointer } from './input/pointer.ts'
import { bindChangelog } from './ui/changelog.ts'
import { bindDialogs } from './ui/dialogs.ts'
import { $ } from './ui/dom.ts'
import { bindHud } from './ui/hud.ts'
import { setupMenu } from './ui/menu.ts'
import { bindMinimap } from './ui/minimap.ts'

await renderer.init($('#stage'))
await document.fonts.ready
for (const bind of [bindPointer, bindKeyboard, bindHud, bindMinimap, bindDialogs, bindChangelog]) bind()
setupMenu()
startDemo()
startLoop()

if (import.meta.env.DEV) Object.assign(window, { debug: { game, camera, selection, advance } })

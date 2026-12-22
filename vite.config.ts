import { defineConfig } from 'vite'
import { attachRooms } from './server/rooms.ts'

// `npm run dev` lance aussi le multijoueur, sur le même port.
export default defineConfig({
  plugins: [{ name: 'multijoueur', configureServer: ({ httpServer }) => { if (httpServer) attachRooms(httpServer as never) } }],
})

import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      // Three static entries, no router (Phase-1 decision stands):
      // the poster at /, the work index at /work/, and the
      // owner-facing services page at /small-business/ (P7).
      // /styleguide/ is deliberately NOT an input: it is dev-only (the
      // design-system proof sheet). `npm run dev` still serves it, because
      // the dev server serves any index.html under the project root; it
      // just never reaches the production dist/.
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        work: fileURLToPath(new URL('./work/index.html', import.meta.url)),
        smallBusiness: fileURLToPath(
          new URL('./small-business/index.html', import.meta.url),
        ),
        // §H colophon — static print-shop "how it's made" route.
        colophon: fileURLToPath(new URL('./colophon/index.html', import.meta.url)),
      },
    },
  },
})

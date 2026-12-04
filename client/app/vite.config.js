import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    // existing imports omit the .vue extension
    extensions: ['.mjs', '.js', '.json', '.vue'],
    alias: [
      { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
      // webpack-only entry imported by pdfvuer, see the shim for details
      {
        find: 'pdfjs-dist/build/pdf.worker.entry',
        replacement: fileURLToPath(new URL('./src/helpers/pdfWorkerEntry.js', import.meta.url))
      }
    ]
  },
  css: {
    preprocessorOptions: {
      scss: {
        additionalData: `
          @import "@/styles/_colors.scss";
          @import "@/styles/_master.scss";
        `,
        quietDeps: true,
        silenceDeprecations: ['import']
      }
    }
  },
  optimizeDeps: {
    // pdf.js ships UMD bundles whose named exports must be pre-bundled together
    include: ['pdfjs-dist', 'pdfjs-dist/web/pdf_viewer.js']
  },
  server: {
    port: 8080 // same port vue-cli used
  },
  build: {
    outDir: 'dist', // the client Dockerfile copies this directory into nginx
    sourcemap: false,
    chunkSizeWarningLimit: 1000
  }
})

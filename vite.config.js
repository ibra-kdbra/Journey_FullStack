import { sentryVitePlugin } from "@sentry/vite-plugin";
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Sourcemaps are only generated when they can be uploaded to Sentry (i.e. a
// SENTRY_AUTH_TOKEN is provided by CI / the hosting provider). They are deleted
// from the build output after upload so they are never served publicly.
// Without a token the plugin is skipped and no sourcemaps are emitted.
const sentryAuthToken = process.env.SENTRY_AUTH_TOKEN

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    sentryAuthToken &&
      sentryVitePlugin({
        org: "jsm-x9",
        project: "javascript-react",
        authToken: sentryAuthToken,
        sourcemaps: {
          filesToDeleteAfterUpload: ["./dist/**/*.map"],
        },
      }),
  ],

  build: {
    sourcemap: sentryAuthToken ? 'hidden' : false
  }
})

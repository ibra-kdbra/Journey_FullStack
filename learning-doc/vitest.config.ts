import { defineConfig } from 'vitest/config'

// Unit tests for the site's own logic. They read the Atlas registry and the
// content tree as plain files, so they need neither a Nuxt build nor the private
// course repository (content/courses/).
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.test.ts'],
  },
})

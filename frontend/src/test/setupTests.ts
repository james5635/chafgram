import { afterEach, beforeEach } from 'vitest'
import { cleanup, configure } from '@testing-library/react'

import '@testing-library/jest-dom/vitest'

// The full suite is CPU-bound; the 1s default times out on legitimate async UI.
configure({ asyncUtilTimeout: 3000 })

// Language preference lives in both localStorage and a cookie; reset both so
// a Japanese case cannot leak into an English assertion in the next test.
beforeEach(() => {
  // Some tests run in a node environment to reproduce SSR; browser globals
  // are absent there.
  if (typeof localStorage !== 'undefined') localStorage.clear()
  if (typeof document !== 'undefined') document.cookie = 'chafgram_language=;max-age=0;path=/'
})

// Unmount components and remove them from the DOM after every test so queries
// never match elements left over from a previous test.
afterEach(() => {
  cleanup()
})

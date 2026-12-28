import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// GitHub Pages serves the project at /rpg/, so built assets need that prefix. The dev server stays at /.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/rpg/' : '/',
  plugins: [react()],
  test: {
    environment: 'node',
    // Sim-heavy tests exceed the 5 s default in a parallel run, and a busy machine (a game running)
    // can triple their time. These limits only catch hangs; they are not speed checks.
    testTimeout: 120_000,
  },
}))

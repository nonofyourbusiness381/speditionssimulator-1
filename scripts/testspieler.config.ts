import { defineConfig } from 'vitest/config'
export default defineConfig({ test: { include: ['scripts/testspieler.test.ts'], disableConsoleIntercept: true } })

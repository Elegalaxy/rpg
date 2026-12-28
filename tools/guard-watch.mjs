// Preloaded into every child of tools/guard.ts. If the guard tool dies, even when force-killed (no signal
// reaches the child then), the child ends itself. The check runs on its own thread because a matrix keeps the
// main thread busy.
import { isMainThread, Worker } from 'node:worker_threads'

const parent = Number(process.env.GUARD_PARENT_PID)

if (isMainThread && Number.isInteger(parent) && parent > 0) {
  const code = `
    const { workerData } = require('node:worker_threads')
    setInterval(() => {
      try {
        process.kill(workerData, 0)
      } catch {
        process.kill(process.pid)
      }
    }, 1000)
  `
  new Worker(code, { eval: true, workerData: parent, execArgv: [] }).unref()
}

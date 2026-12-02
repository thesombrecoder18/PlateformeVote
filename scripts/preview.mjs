import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'

const next = createRequire(import.meta.url).resolve('next/dist/bin/next')
const env = { ...process.env, PLATEFORMEVOTE_PREVIEW: '1' }

function run(args) {
  return new Promise((resolve, reject) => {
    const command = spawn(process.execPath, [next, ...args], { env, stdio: 'inherit' })
    command.once('error', reject)
    command.once('exit', (code) => resolve(code ?? 1))
  })
}

const build = await run(['build'])
process.exitCode = build === 0
  ? await run(['start', '--hostname', '127.0.0.1', '--port', '3101'])
  : build

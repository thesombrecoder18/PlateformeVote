import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options })
  if (result.error?.code === 'ENOENT') throw new Error(`Commande introuvable : ${command}`)
  if (result.status !== 0) throw new Error(`Échec de ${command} ${args.join(' ')}`)
  return result.stdout
}

try {
  const output = run('supabase', ['status', '-o', 'json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  })
  const { API_URL, ANON_KEY, PUBLISHABLE_KEY, SERVICE_ROLE_KEY, SECRET_KEY, MAILPIT_URL, INBUCKET_URL } = JSON.parse(output)
  const url = API_URL && new URL(API_URL)
  const publicKey = ANON_KEY || PUBLISHABLE_KEY
  const serviceKey = SERVICE_ROLE_KEY || SECRET_KEY
  if (
    !url ||
    !['http:', 'https:'].includes(url.protocol) ||
    !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
    url.username ||
    url.password ||
    !publicKey ||
    !serviceKey
  ) {
    throw new Error('Configuration incomplète ou API Supabase hors de la boucle locale')
  }

  const env = {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: url.origin,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: publicKey,
    WORKSPACE_ONBOARDING_ENABLED: 'false',
    CENTRAL_AUTH_E2E: 'false',
    BACKOFFICE_SANDBOX: 'true',
    BACKOFFICE_E2E: 'true',
    BACKOFFICE_TEST_MAIL_URL: MAILPIT_URL || INBUCKET_URL || 'http://127.0.0.1:54324',
    BACKOFFICE_DEMO_PASSWORD:
      process.env.BACKOFFICE_DEMO_PASSWORD || randomBytes(24).toString('hex'),
  }
  const pnpmOptions = { env, shell: process.platform === 'win32' }
  const full = process.argv.includes('--disposable')
  run('supabase', ['migration', 'up', '--local'])
  run('supabase', ['test', 'db'])
  run(process.execPath, ['scripts/seed-backoffice.mjs'], {
    env: { ...env, SUPABASE_SERVICE_ROLE_KEY: serviceKey },
  })
  run('pnpm', ['build'], pnpmOptions)
  run(
    'pnpm',
    [
      'exec', 'playwright', 'test', 'tests/e2e/backoffice.spec.ts',
      process.env.GITHUB_ACTIONS === 'true' ? '--reporter=line,github' : '--reporter=line',
    ],
    pnpmOptions,
  )
  if (full) {
    run(
      'pnpm',
      [
        'exec',
        'playwright',
        'test',
        'tests/e2e/central-auth.spec.ts',
        'tests/e2e/onboarding.spec.ts',
        '--reporter=line',
      ],
      {
        ...pnpmOptions,
        env: {
          ...env,
          WORKSPACE_ONBOARDING_ENABLED: 'true',
          BACKOFFICE_SANDBOX: 'false',
          BACKOFFICE_E2E: 'false',
          CENTRAL_AUTH_E2E: 'true',
          SUPABASE_SERVICE_ROLE_KEY: serviceKey,
        },
      },
    )
    run('pnpm', ['exec', 'playwright', 'test', '--reporter=line'], {
      ...pnpmOptions,
      env: { ...env, BACKOFFICE_SANDBOX: 'false', BACKOFFICE_E2E: 'false' },
    })
  }
} catch (error) {
  console.error(error instanceof SyntaxError ? 'Réponse JSON Supabase invalide' : error.message)
  process.exitCode = 1
}

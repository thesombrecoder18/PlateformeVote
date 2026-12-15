import { createClient } from '@supabase/supabase-js'

const url = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '')
if (
  process.env.BACKOFFICE_SANDBOX !== 'true' ||
  !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
  !['http:', 'https:'].includes(url.protocol) ||
  url.username ||
  url.password
) {
  throw new Error('The seed requires a loopback Supabase instance and BACKOFFICE_SANDBOX=true')
}

const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
const password = process.env.BACKOFFICE_DEMO_PASSWORD
if (!secret || !password || password.length < 12) {
  throw new Error('Set the local service key and a sandbox password of at least 12 characters')
}

const client = createClient(url.origin, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
})
const organizations = [
  {
    tenant_id: '86aac190-2410-4c93-80c1-dd7adcb1dd01',
    slug: 'demo-a',
    name: 'Organisation fictive A',
    email: 'gestion-a@example.com',
  },
  {
    tenant_id: '86aac190-2410-4c93-80c1-dd7adcb1dd02',
    slug: 'demo-b',
    name: 'Organisation fictive B',
    email: 'gestion-b@example.com',
  },
]

const users = new Map()
for (let page = 1; ; page++) {
  const { data, error } = await client.auth.admin.listUsers({ page, perPage: 100 })
  if (error) throw new Error('Unable to list accounts on local Supabase')
  for (const user of data.users) users.set(user.email, user)
  if (data.users.length < 100) break
}

for (const { email, ...organization } of organizations) {
  const previous = users.get(email)
  if (previous && previous.app_metadata.backoffice_sandbox !== true) {
    throw new Error('A non-sandbox account already uses a fixture address')
  }
  const account = previous
    ? await client.auth.admin.updateUserById(previous.id, { password })
    : await client.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        app_metadata: { backoffice_sandbox: true },
      })
  if (account.error || !account.data.user)
    throw new Error('Unable to provision the sandbox account')
  const { error } = await client
    .from('organizations')
    .upsert({ ...organization, status: 'active' }, { onConflict: 'tenant_id' })
  if (error)
    throw new Error('Unable to provision the sandbox organization. Apply local migrations first.')
  const result = await client.from('organization_memberships').upsert({
    tenant_id: organization.tenant_id,
    user_id: account.data.user.id,
    role: organization.slug === 'demo-a' ? 'organization_admin' : 'election_manager',
  })
  if (result.error) throw new Error('Unable to assign the sandbox manager')
  console.log(`${organization.name} · ${email}`)
}

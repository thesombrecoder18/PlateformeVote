export function normalizeVoterEmail(value: string) {
  const email = value.trim().toLowerCase()
  const local = email.split('@', 1)[0]
  return email.length <= 254 &&
    local.length <= 64 &&
    /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(
      email,
    ) &&
    !local.startsWith('.') &&
    !local.endsWith('.') &&
    !local.includes('..')
    ? email
    : null
}

export function parseVoterImport(value: string) {
  if (value.length > 66_000) return { error: 'limit' as const }
  const rows = value.replace(/^\uFEFF/, '').split(/\r\n|\r|\n/)
  const addresses = new Set<string>()
  const invalid: number[] = []
  let duplicates = 0
  let hasHeaderOrData = false
  for (const [index, row] of rows.entries()) {
    const cell = row.trim().replace(/^"([^"]+)"$/, '$1').trim()
    if (!cell) continue
    if (!hasHeaderOrData && cell.toLowerCase() === 'email') {
      hasHeaderOrData = true
      continue
    }
    hasHeaderOrData = true
    const address = normalizeVoterEmail(cell)
    if (!address) {
      invalid.push(index + 1)
    } else if (addresses.has(address)) {
      duplicates++
    } else {
      addresses.add(address)
    }
  }
  if (addresses.size + duplicates + invalid.length > 250) return { error: 'limit' as const }
  if (invalid.length) return { error: 'invalid' as const, invalid }
  if (!addresses.size) return { error: 'empty' as const }
  return { emails: Array.from(addresses), duplicates }
}

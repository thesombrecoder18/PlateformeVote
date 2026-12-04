export function parseVoterImport(value: string) {
  if (value.length > 66_000) return { error: 'limit' as const }
  const rows = value.replace(/^\uFEFF/, '').split(/\r?\n/)
  const addresses = new Set<string>()
  const invalid: number[] = []
  let duplicates = 0
  let hasHeaderOrData = false
  for (const [index, row] of rows.entries()) {
    const address = row
      .trim()
      .replace(/^"([^"]+)"$/, '$1')
      .toLowerCase()
    if (!address) continue
    if (!hasHeaderOrData && address === 'email') {
      hasHeaderOrData = true
      continue
    }
    hasHeaderOrData = true
    if (
      address.length > 254 ||
      !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(
        address,
      ) ||
      address.startsWith('.') ||
      address.split('@')[0].endsWith('.') ||
      address.split('@')[0].includes('..')
    ) {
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

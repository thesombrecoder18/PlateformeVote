const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10]
const MAX_SIZE = 128 * 1024

export function normalizeOrganizationLogo(bytes: Uint8Array) {
  if (
    bytes.length < 45 ||
    bytes.length > MAX_SIZE ||
    !PNG_SIGNATURE.every((byte, index) => bytes[index] === byte)
  )
    return null
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let cursor = 8
  let seenImageData = false
  const chunks = [bytes.subarray(0, 8)]
  while (cursor + 12 <= bytes.length) {
    const length = view.getUint32(cursor)
    const type = view.getUint32(cursor + 4)
    const next = cursor + 12 + length
    if (
      next > bytes.length ||
      crc32(bytes.subarray(cursor + 4, next - 4)) !== view.getUint32(next - 4)
    )
      return null
    if (cursor === 8) {
      if (type !== 0x49484452 || length !== 13) return null
      const width = view.getUint32(cursor + 8)
      const height = view.getUint32(cursor + 12)
      if (width < 1 || width > 1024 || height < 1 || height > 1024) return null
    } else if (type === 0x49484452) {
      return null
    }
    if (type === 0x49444154 && length > 0) seenImageData = true
    switch (type) {
      case 0x49454e44: // IEND
        if (length !== 0 || !seenImageData || next !== bytes.length) return null
        chunks.push(bytes.subarray(cursor, next))
        return Buffer.concat(chunks)
      case 0x49484452: // IHDR
      case 0x504c5445: // PLTE
      case 0x49444154: // IDAT
      case 0x74524e53: // tRNS
        chunks.push(bytes.subarray(cursor, next))
        break
      default:
        if ((type & 0x20000000) === 0) return null
    }
    cursor = next
  }
  return null
}

export async function readOrganizationLogo(form: FormData) {
  const upload = form.get('logo')
  const removing = form.get('removeLogo') === 'on'
  if (!(upload instanceof File) || upload.size === 0) return { logo: removing ? null : undefined }
  if (removing || upload.type !== 'image/png' || upload.size > MAX_SIZE)
    return { error: true } as const
  const normalized = normalizeOrganizationLogo(new Uint8Array(await upload.arrayBuffer()))
  if (!normalized) return { error: true } as const
  return { logo: normalized.toString('base64') }
}

export function logoDataUrl(logo: string | null | undefined) {
  return logo ? `data:image/png;base64,${logo}` : undefined
}
import { crc32 } from 'node:zlib'

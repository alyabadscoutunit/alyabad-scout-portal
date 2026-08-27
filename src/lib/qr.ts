import QRCode from 'qrcode'

/** Deep link a scanned QR resolves to (member profile inside the portal). */
export const memberDeepLink = (grId: string): string =>
  `${window.location.origin}${window.location.pathname}#/members/${grId}`

const cache = new Map<string, string>()

/** Data-URL PNG of the member QR code (cached per GR ID). */
export async function memberQrDataUrl(grId: string, size = 160): Promise<string> {
  const key = `${grId}@${size}`
  const hit = cache.get(key)
  if (hit) return hit
  const url = await QRCode.toDataURL(memberDeepLink(grId), {
    width: size,
    margin: 1,
    color: { dark: '#17231d', light: '#ffffff' },
    errorCorrectionLevel: 'M',
  })
  cache.set(key, url)
  return url
}

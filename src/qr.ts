// Draws `text` on the canvas, loading the QR library on first use.
// Rejects when the library does not load or the text does not fit in a QR code.
// Draws nothing if `isCurrent()` is false by the time the library is ready.
export async function renderQr(
  containerId: string,
  text: string,
  isCurrent: () => boolean,
): Promise<void> {
  const { default: QRCode } = await import('qrcode')
  const element = document.querySelector<HTMLCanvasElement>(`#${containerId}`)
  if (!element || !isCurrent()) return
  await QRCode.toCanvas(element, text, {
    width: 240,
    margin: 0,
    errorCorrectionLevel: 'M',
    color: { dark: '#0F1E18', light: '#ffffff' },
  })
}

export function clearQr(containerId: string): void {
  const element = document.querySelector<HTMLCanvasElement>(`#${containerId}`)
  if (!element) return
  const ctx = element.getContext('2d')
  if (ctx) ctx.clearRect(0, 0, element.width, element.height)
}

export function downloadQr(containerId: string, filename = 'zzlink-qr.png'): void {
  const element = document.querySelector<HTMLCanvasElement>(`#${containerId}`)
  if (!element) return
  const a = document.createElement('a')
  a.href = element.toDataURL('image/png')
  a.download = filename
  a.click()
}

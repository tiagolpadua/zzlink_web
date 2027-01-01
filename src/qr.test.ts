import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import QRCode from 'qrcode'
import { clearQr, downloadQr, renderQr } from './qr'

vi.mock('qrcode', () => ({ default: { toCanvas: vi.fn(() => Promise.resolve()) } }))

const toCanvas = vi.mocked(QRCode.toCanvas)
const clearRect = vi.fn()
const canvas = {
  width: 240,
  height: 240,
  getContext: () => ({ clearRect }),
  toDataURL: () => 'data:image/png;base64,AAAA',
}
const anchor = { href: '', download: '', click: vi.fn() }
const querySelector = vi.fn<(selector: string) => unknown>()

beforeEach(() => {
  vi.clearAllMocks()
  querySelector.mockReturnValue(canvas)
  vi.stubGlobal('document', { querySelector, createElement: () => anchor })
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('renderQr', () => {
  it('draws the text on the canvas', async () => {
    await renderQr('box', 'https://wa.me/1', () => true)
    expect(querySelector).toHaveBeenCalledWith('#box')
    expect(toCanvas).toHaveBeenCalledWith(
      canvas,
      'https://wa.me/1',
      expect.objectContaining({ width: 240 }),
    )
  })

  it('draws nothing when it is no longer wanted', async () => {
    await renderQr('box', 'https://wa.me/1', () => false)
    expect(toCanvas).not.toHaveBeenCalled()
  })

  it('reports a text that does not fit', async () => {
    toCanvas.mockRejectedValueOnce(new Error('too big'))
    await expect(renderQr('box', 'long', () => true)).rejects.toThrow('too big')
  })
})

describe('clearQr', () => {
  it('erases the whole canvas', () => {
    clearQr('box')
    expect(clearRect).toHaveBeenCalledWith(0, 0, 240, 240)
  })
})

describe('downloadQr', () => {
  it('saves the canvas as a PNG', () => {
    downloadQr('box')
    expect(anchor).toMatchObject({
      href: 'data:image/png;base64,AAAA',
      download: 'zzlink-qr.png',
    })
    expect(anchor.click).toHaveBeenCalledOnce()
  })
})

it('does nothing without the canvas', async () => {
  querySelector.mockReturnValue(null)
  await renderQr('box', 'text', () => true)
  clearQr('box')
  downloadQr('box')
  expect(toCanvas).not.toHaveBeenCalled()
  expect(clearRect).not.toHaveBeenCalled()
  expect(anchor.click).not.toHaveBeenCalled()
})

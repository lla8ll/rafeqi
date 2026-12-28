import { describe, expect, it } from 'vitest'
import jsQR from 'jsqr'
import { loadQrLib } from './QrTool.jsx'

function decode(qr) {
  const modules = qr.getModuleCount()
  const quiet = 4
  const scale = 8
  const width = (modules + 2 * quiet) * scale
  const rgba = new Uint8ClampedArray(width * width * 4).fill(255)
  for (let row = 0; row < modules; row++) {
    for (let col = 0; col < modules; col++) {
      if (!qr.isDark(row, col)) continue
      for (let y = (row + quiet) * scale; y < (row + quiet + 1) * scale; y++) {
        for (let x = (col + quiet) * scale; x < (col + quiet + 1) * scale; x++) {
          const pixel = (y * width + x) * 4
          rgba[pixel] = rgba[pixel + 1] = rgba[pixel + 2] = 0
        }
      }
    }
  }
  return jsQR(rgba, width, width, { inversionAttempts: 'dontInvert' })?.data
}

describe('QR UTF-8', () => {
  it('loads the installed ESM QR generator without obsolete UTF-8 helpers', async () => {
    await expect(loadQrLib()).resolves.toEqual(expect.any(Function))
  })
  it.each(['مرحبًا يا عبدالله', '🧪✨🙂', 'العربية 🧪✨ — QR'])('decodes the exact text %s', async (text) => {
    const qrcode = await loadQrLib()
    const qr = qrcode(0, 'M')
    qr.addData(text, 'Byte')
    qr.make()
    expect(decode(qr)).toBe(text)
  })
})

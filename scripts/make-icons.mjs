// Generate exact project icon derivatives from immutable supplied source (no redesign).
import sharp from 'sharp'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const original = readFileSync(new URL('../assets/brand/rafeqi-original.png', import.meta.url))
mkdirSync('public/icons', { recursive: true })
const raster = async size => sharp(original).resize(size, size, { kernel: 'lanczos3', fit: 'contain' }).flatten({ background: '#07112E' }).png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer()
const maskable = async size => {
  // All artwork corners stay inside the maskable 40%-radius safe circle.
  const innerSize = Math.floor(size * 0.56) // < 0.8 / sqrt(2)
  const inner = await raster(innerSize)
  const composited = await sharp({ create: { width: size, height: size, channels: 3, background: '#07112E' } })
    .composite([{ input: inner, gravity: 'centre' }]).png().toBuffer()
  return sharp(composited).removeAlpha().png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer()
}
const small = await Promise.all([16, 32].map(raster))
for (const [i, size] of [16, 32].entries()) writeFileSync(`public/icons/favicon-${size}.png`, small[i])
for (const size of [96, 192, 512]) writeFileSync(`public/icons/icon-${size}.png`, await raster(size))
for (const size of [192, 512]) writeFileSync(`public/icons/icon-maskable-${size}.png`, await maskable(size))
writeFileSync('public/apple-touch-icon.png', await raster(180))
// Legacy favicon.svg clients receive the new source too; avoid loading the larger asset.
writeFileSync('public/favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><image width="32" height="32" href="data:image/png;base64,${small[1].toString('base64')}"/></svg>\n`)
// Standards-compatible ICO container carrying PNG images (16 and 32 pixels).
const header = Buffer.alloc(6 + 16 * small.length)
header.writeUInt16LE(1, 2); header.writeUInt16LE(small.length, 4)
let offset = header.length
for (const [i, size] of [16, 32].entries()) {
  const p = 6 + i * 16
  header[p] = size; header[p + 1] = size
  header.writeUInt16LE(1, p + 4); header.writeUInt16LE(32, p + 6)
  header.writeUInt32LE(small[i].length, p + 8); header.writeUInt32LE(offset, p + 12)
  offset += small[i].length
}
writeFileSync('public/favicon.ico', Buffer.concat([header, ...small]))
console.log('Brand icon derivatives generated; original unchanged')

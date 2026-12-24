import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import sharp from 'sharp'
const read = file => readFileSync(new URL(`../../${file}`, import.meta.url))
const manifest = JSON.parse(read('twa-manifest.json'))
const links = JSON.parse(read('public/.well-known/assetlinks.json'))
const assets = [ ['icons/favicon-16.png',16], ['icons/favicon-32.png',32], ['icons/icon-96.png',96], ['apple-touch-icon.png',180], ['icons/icon-192.png',192], ['icons/icon-512.png',512], ['icons/icon-maskable-192.png',192], ['icons/icon-maskable-512.png',512] ]

describe('3bot Rafeqi identity assets', () => {
  it('preserves the exact supplied source and does not use it as a public asset', () => {
    expect(createHash('sha256').update(read('assets/brand/rafeqi-original.png')).digest('hex')).toBe('e0171755783d70c5c2273a7618fd8a2f5947ee42624b4d3c92637d187750d344')
    expect(read('index.html').toString()).not.toContain('rafeqi-original.png')
  })
  it('has actual opaque PNG dimensions and correct maskable padding', async () => {
    for (const [file, size] of assets) {
      const data = read(`public/${file}`)
      const m = await sharp(data).metadata()
      expect([m.width,m.height,m.format,m.hasAlpha]).toEqual([size,size,'png',false])
      if (file.includes('maskable')) {
        const {data: pixels,info} = await sharp(data).removeAlpha().raw().toBuffer({resolveWithObject:true})
        const bg = [7,17,46]; const r = size * 0.4
        // No pixels outside safe circle may contain artwork (all background).
        let outside = 0
        for (let y=0;y<size;y++) for(let x=0;x<size;x++) {
          if (Math.hypot(x+.5-size/2,y+.5-size/2)<=r) continue
          const at=(y*size+x)*info.channels
          if (bg.some((v,i)=>pixels[at+i]!==v)) outside++
        }
        expect(outside).toBe(0)
      }
    }
  })
  it('retains Android identity and uses exact site icon URLs/colors', () => {
    expect(manifest.packageId).toBe('com.threebot.rafeqi')
    expect(manifest.host).toBe('rafeqi.vercel.app')
    expect(manifest.fullScopeUrl).toBe('https://rafeqi.vercel.app/')
    expect(manifest.iconUrl).toBe('https://rafeqi.vercel.app/icons/icon-512.png')
    expect(manifest.maskableIconUrl).toBe('https://rafeqi.vercel.app/icons/icon-maskable-512.png')
    expect(manifest.signingKey).toEqual({path:'./android.keystore',alias:'rafeqi'})
    expect(links.find(x=>x.target.package_name===manifest.packageId).target.sha256_cert_fingerprints).toContain('6A:63:1C:52:BB:B0:02:3E:C6:B3:21:0B:F4:D2:D1:AF:84:8F:D2:E4:E3:F0:5D:74:CF:5A:36:26:A7:E4:F0:7F')
    expect([manifest.themeColor,manifest.themeColorDark,manifest.backgroundColor]).toEqual(['#101C42','#07112E','#F5F7FF'])
  })
  it('uses CSP-compatible first-paint theme and cache-revision assets', () => {
    const html=read('index.html').toString(), cfg=read('vite.config.js').toString()
    expect(html).toContain('src="/theme-init.js"')
    expect(html).toContain('sizes="16x16"')
    expect(html).toContain('sizes="32x32"')
    expect(cfg).toContain('icon-maskable-192.png')
    expect(cfg).toContain('favicon.ico')
    expect(cfg).toContain('theme-init.js')
    expect(read('public/theme-init.js').toString()).toContain("localStorage.getItem('rafeqi-theme')")
  })
})

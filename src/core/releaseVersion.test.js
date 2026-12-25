import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { extractReleaseNotes } from '../../scripts/release-notes.mjs'

const read = file => readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8')
const pkg = JSON.parse(read('package.json'))
const lock = JSON.parse(read('package-lock.json'))
const twa = JSON.parse(read('twa-manifest.json'))
const changelog = read('CHANGELOG.md')
const workflow = read('.github/workflows/android-twa.yml')

describe('unified app and Android release version', () => {
  it('keeps package, lockfile, TWA manifest and changelog on one version', () => {
    expect(pkg.version).toBe('2.0.0')
    expect(lock.version).toBe(pkg.version)
    expect(lock.packages[''].version).toBe(pkg.version)
    expect(twa.appVersion).toBe(pkg.version)
    expect(twa.appVersionName).toBe(pkg.version)
    expect(twa.packageId).toBe('com.threebot.rafeqi')
    expect(changelog).toContain(`## ${pkg.version} `)
  })

  it('increments versionCode past the previous signed build', () => {
    expect(twa.appVersionCode).toBe(3)
  })

  it('generates Arabic release notes from the changelog section', () => {
    const notes = extractReleaseNotes(changelog, pkg.version)
    expect(notes).toContain('الأقسام الإضافية الأربعة والعشرون')
    expect(notes).toContain('SHA256SUMS')
    expect(notes).not.toContain('## 1.5.0')
  })

  it('fails closed for a missing or malformed release version', () => {
    expect(() => extractReleaseNotes(changelog, '9.9.9')).toThrow()
    expect(() => extractReleaseNotes(changelog, '2.0')).toThrow()
    expect(() => extractReleaseNotes(changelog, '')).toThrow()
  })

  it('publishes signed APK, AAB and SHA256SUMS only on explicit request', () => {
    expect(workflow).toContain('publish_release')
    expect(workflow).toContain('SHA256SUMS')
    expect(workflow).toContain('--notes-file')
    expect(workflow).toContain('gh release create')
    expect(workflow).toContain('Refusing to publish')
  })
})

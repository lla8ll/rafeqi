import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'
import { validateTwaSource, verifyAndroidArtifacts } from '../../scripts/verify-android-artifacts.mjs'

const source = JSON.parse(readFileSync(new URL('../../twa-manifest.json', import.meta.url), 'utf8'))
const links = JSON.parse(readFileSync(new URL('../../public/.well-known/assetlinks.json', import.meta.url), 'utf8'))
const fingerprint = 'AB'.repeat(32)
const testManifest = { packageId: 'com.example.synthetic', host: 'example.invalid', fullScopeUrl: 'https://example.invalid/', webManifestUrl: 'https://example.invalid/manifest.webmanifest', appVersionName: '1.5.0', appVersion: '1.5.0', appVersionCode: 2 }
const testLinks = [{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: testManifest.packageId, sha256_cert_fingerprints: [fingerprint.match(/../g).join(':')] } }]
const apk = `Signer #1 certificate SHA-256 digest: ${fingerprint.toLowerCase()}\n`
const aab = `Certificate fingerprints:\n SHA256: ${fingerprint.match(/../g).join(':')}\n`
const badging = "package: name='com.example.synthetic' versionCode='2' versionName='1.5.0'\n"
const correct = { manifest: testManifest, assetlinks: testLinks, badging, apkCerts: apk, aabCerts: aab, signing: 'release' }

describe('Android TWA artifact verification', () => {
  it('defines the canonical Bubblewrap appVersion and catalog compatibility key', () => {
    expect(source.appVersion).toBe(source.appVersionName)
    expect(() => validateTwaSource(source, links)).not.toThrow()
  })
  it('rejects missing or mismatched Bubblewrap version and untrusted host', () => {
    expect(() => validateTwaSource({ ...testManifest, appVersion: undefined }, testLinks)).toThrow(/appVersion/)
    expect(() => validateTwaSource({ ...testManifest, webManifestUrl: 'https://other.invalid/manifest' }, testLinks)).toThrow(/host/)
  })
  it('accepts an exact release package version and matching signing certificate', () => {
    expect(() => verifyAndroidArtifacts(correct)).not.toThrow()
  })
  it('rejects an absent versionName, wrong versionCode or wrong package', () => {
    for (const altered of [badging.replace("versionName='1.5.0'", ''), badging.replace("versionCode='2'", "versionCode='1'"), badging.replace('com.example.synthetic', 'other.package')])
      expect(() => verifyAndroidArtifacts({ ...correct, badging: altered })).toThrow(/package or version/)
  })
  it('rejects absent or mismatched APK/AAB certificates and incorrect release fingerprint', () => {
    for (const altered of [{ apkCerts: '' }, { aabCerts: '' }, { aabCerts: aab.replaceAll('AB:', 'CD:') }, { assetlinks: [{ ...testLinks[0], target: { ...testLinks[0].target, sha256_cert_fingerprints: ['CD'.repeat(32)] } }] }])
      expect(() => verifyAndroidArtifacts({ ...correct, ...altered })).toThrow(/certificate/)
  })
  // AOSP's release checker documents SDK-range signer labels for v3.1 (and legacy #N).
  it('accepts modern SDK-range signer labels only if every signer has the same certificate', () => {
    const modern = `Signer (minSdkVersion=24, maxSdkVersion=32) certificate SHA-256 digest: ${fingerprint.toLowerCase()}\nSigner (minSdkVersion=33 (dev release=true), maxSdkVersion=2147483647) certificate SHA-256 digest: ${fingerprint}\n`
    expect(() => verifyAndroidArtifacts({ ...correct, apkCerts: modern })).not.toThrow()
    expect(() => verifyAndroidArtifacts({ ...correct, apkCerts: apk + modern })).not.toThrow()
    expect(() => verifyAndroidArtifacts({ ...correct, apkCerts: modern.replace(fingerprint, 'CD'.repeat(32)) })).toThrow(/certificate/)
  })
  it('rejects a malformed certificate signer record even beside a known signer', () => {
    expect(() => verifyAndroidArtifacts({ ...correct, apkCerts: apk + `Signer (unknown-label) certificate SHA-256 digest: ${fingerprint}\n` })).toThrow(/certificate/)
    expect(() => verifyAndroidArtifacts({ ...correct, apkCerts: apk + 'Signer #2 certificate SHA-256 digest: not-a-digest\n' })).toThrow(/certificate/)
  })
  it('handles leading whitespace and CRLF; does not confuse public key or source stamp with app certificate', () => {
    const extra = `Signer #1 public key SHA-256 digest: ${'CD'.repeat(32)}\nSource Stamp Signer certificate SHA-256 digest: ${'CD'.repeat(32)}\n`
    expect(() => verifyAndroidArtifacts({ ...correct, apkCerts: '  ' + apk.replace('\n','\r\n') + extra })).not.toThrow()
  })
  it('allows a self-consistent debug artifact without treating its cert as production', () => {
    const debug = { ...correct, signing: 'debug', apkCerts: apk.replace(fingerprint.toLowerCase(), 'cd'.repeat(32)), aabCerts: aab.replaceAll('AB', 'CD') }
    expect(() => verifyAndroidArtifacts(debug)).not.toThrow()
    expect(() => verifyAndroidArtifacts({ ...debug, signing: 'release' })).toThrow(/certificate/)
  })
})

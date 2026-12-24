import { readFileSync } from 'node:fs'
import { X509Certificate } from 'node:crypto'
import { describe, it, expect } from 'vitest'
import { validateTwaSource, verifyAndroidArtifacts } from '../../scripts/verify-android-artifacts.mjs'

const source = JSON.parse(readFileSync(new URL('../../twa-manifest.json', import.meta.url), 'utf8'))
const links = JSON.parse(readFileSync(new URL('../../public/.well-known/assetlinks.json', import.meta.url), 'utf8'))
// Synthetic public certificate fixtures; no production key material.
const certA = `-----BEGIN CERTIFICATE-----
MIIDJzCCAg+gAwIBAgIUVU2+Sx1EXxFIdUNmFsdD1HsCp0wwDQYJKoZIhvcNAQEL
BQAwIzEhMB8GA1UEAwwYc3ludGhldGljLXJlbGVhc2UtdGVzdC1BMB4XDTI2MTIy
NDE5MDcyOFoXDTM2MTIyMTE5MDcyOFowIzEhMB8GA1UEAwwYc3ludGhldGljLXJl
bGVhc2UtdGVzdC1BMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAuAp4
Eftm1YEOwmqQFhRFhjMbfBom5DZEX47LXBiuGsD8V+g3ESfQkAphsMXo3ao6xcMY
3jmfFTCfKnLrsB3baYMebLD9nMRF0RNl0+a99wUFDGHdpcosQqfm6lqhPfsEBrSO
8wXzzKhqqq4t3oSLljDwUGjKhouhcYOpCc0gd6sLsfjlzNi9uiXfMQRNar7y8bml
5MQsNtRbxRTKPnsvgHargkZNkCSRvSnVJBV2XqEneqXSfb/4R8e6PwxmwGeTfTal
/Y8ggGfeEh83NARvrbmIyas2/9FpKqDOMbKsc67egfPp5tVyKxDxQ6PKkuQROkGr
rub+b/smnNFGvDTtLwIDAQABo1MwUTAdBgNVHQ4EFgQUCX2ORJlWEIj0zB/ITa2q
RfyOCj0wHwYDVR0jBBgwFoAUCX2ORJlWEIj0zB/ITa2qRfyOCj0wDwYDVR0TAQH/
BAUwAwEB/zANBgkqhkiG9w0BAQsFAAOCAQEAo/WhEwtY0GBKieqm2QaeLPpepflM
AuwldnRHC4wH5Vr5ybKyVzjqDusE1V+zk7bCuSPJ6EjFpnjf6F47zKoXcYrCJD9U
UuzzAFHG0f9bSiy0VV91PHa4UK1V31XDS3qelmFDVMxTzG0/J7IqUj3d6BZwd0I8
21nS6XP34OqrqH2ME3wC0PE6EJzSd29ZO/Eznc4e1hQrHFBn4tfKkhtkyOSnBvrg
R4B28CfSwMmKLrOTMHfmVNrmJnwcr2UshGxRV0R0tFRwgCdhRBNbwFaJvYoo1RuU
eaNMSxxif5oOZbpSeJYLYn4kxwWkn6ytznYWqyWAMobVSJgiKhwgOyW+7g==
-----END CERTIFICATE-----
`
const certB = `-----BEGIN CERTIFICATE-----
MIIDJzCCAg+gAwIBAgIUc49y2URWaj5KDPo1oW86TbCLf2EwDQYJKoZIhvcNAQEL
BQAwIzEhMB8GA1UEAwwYc3ludGhldGljLXJlbGVhc2UtdGVzdC1CMB4XDTI2MTIy
NDE5MDcyOFoXDTM2MTIyMTE5MDcyOFowIzEhMB8GA1UEAwwYc3ludGhldGljLXJl
bGVhc2UtdGVzdC1CMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAuBZ6
5/5wXAr8ofWutimwlmtXZueJ+Re14Qtca6AodwpDxgslmGcHH2zmdzKiYnXYjxU8
WBgaoERTCESixFyxFtl6QyLEFeNedc+MVQH6MICRLOi1J+p3E87KFXJGtXkbyQCT
cgVQStmsHLTFBCTPOBQLvNnIlZJpxf8MMqd0YRVj+wcGoaNHPpU/SL0ud09tbfpd
fKB8wBjYXVN4net/vcszhtHzg+IdCJhqDBH/3stf9ZdAijGl/03GYCBaA63VBnfn
9Xlmkesf2b9k9i6jkqc0UBus9NznohOYtuQzhjaoyeqfgDS13jNYh68T99t70g91
FrQBIY0enOJ+9uquTwIDAQABo1MwUTAdBgNVHQ4EFgQUEl3TH7o0MZeUDPNZEshu
wba44w8wHwYDVR0jBBgwFoAUEl3TH7o0MZeUDPNZEshuwba44w8wDwYDVR0TAQH/
BAUwAwEB/zANBgkqhkiG9w0BAQsFAAOCAQEAAxJR1PEdgaX0l8pIVmoe0Lviz44o
FN2cWLtRHxLzHWtgPdG557uXtLrFQOMS4Oc3f/fF+yzHEzxEJkx8L1qAcFISpZjD
8Lpcq+fd5ivydQv9M2uebJRbNRgLh9MVmKL1x6tDNqwatwZBhhiYdWTI3lAwkH5K
f1JUsDd8TwLeHLN3/57ahG671j++sHpKKamNofCBR4WPXbRpSan88SkVHDxF4gQy
UwO3cRzGAy48RC+bLCKpj89TyQkYEwX9rhj58M5oWpjHF0xG2Z+kh5k1KUHtLPjr
PTO61xfJR1SahmzP2rSiOeSGidFDIQPLTq5tH4RNpK2gaCixO+U2rajzPA==
-----END CERTIFICATE-----
`
const fingerprint = new X509Certificate(certA).fingerprint256.replaceAll(':', '')
const testManifest = { packageId: 'com.example.synthetic', host: 'example.invalid', fullScopeUrl: 'https://example.invalid/', webManifestUrl: 'https://example.invalid/manifest.webmanifest', appVersionName: '1.5.0', appVersion: '1.5.0', appVersionCode: 2 }
const testLinks = [{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: testManifest.packageId, sha256_cert_fingerprints: [fingerprint.match(/../g).join(':')] } }]
const apk = `Signer #1:\n${certA}`
const aab = `Certificate:\n${certA}`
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
    for (const altered of [{ apkCerts: '' }, { aabCerts: '' }, { aabCerts: certB }, { assetlinks: [{ ...testLinks[0], target: { ...testLinks[0].target, sha256_cert_fingerprints: ['CD'.repeat(32)] } }] }])
      expect(() => verifyAndroidArtifacts({ ...correct, ...altered })).toThrow(/certificate/)
  })
  it('accepts repeated identical PEM certificates regardless of tool label and CRLF', () => {
    const modern = `Signer (minSdkVersion=24, maxSdkVersion=32):\n${certA}Signer (minSdkVersion=33):\n${certA}`
    expect(() => verifyAndroidArtifacts({ ...correct, apkCerts: modern })).not.toThrow()
    expect(() => verifyAndroidArtifacts({ ...correct, apkCerts: modern.replaceAll('\n', '\r\n') })).not.toThrow()
  })
  it('rejects missing, unclosed, invalid base64 or invalid DER certificate blocks beside a valid one', () => {
    for (const malformed of ['-----BEGIN CERTIFICATE-----\n', '-----END CERTIFICATE-----', '-----BEGIN CERTIFICATE-----\nX!Y=\n-----END CERTIFICATE-----', '-----BEGIN CERTIFICATE-----\nYWJj\n-----END CERTIFICATE-----']) {
      expect(() => verifyAndroidArtifacts({ ...correct, apkCerts: apk + malformed })).toThrow(/certificate/i)
      expect(() => verifyAndroidArtifacts({ ...correct, aabCerts: aab + malformed })).toThrow(/certificate/i)
    }
  })
  it('fails closed on distinct certificates including unexpected source stamps or rotation', () => {
    expect(() => verifyAndroidArtifacts({ ...correct, apkCerts: apk + `Source Stamp Signer:\n${certB}` })).toThrow(/certificate/i)
    expect(() => verifyAndroidArtifacts({ ...correct, aabCerts: aab + certB })).toThrow(/certificate/i)
  })
  it('does not accept matching digest text in place of actual certificates', () => {
    expect(() => verifyAndroidArtifacts({ ...correct, apkCerts: `Signer #1 certificate SHA-256 digest: ${fingerprint}` })).toThrow(/certificate/i)
  })
  it('allows a self-consistent debug artifact without treating its cert as production', () => {
    const debug = { ...correct, signing: 'debug', apkCerts: certB, aabCerts: certB }
    expect(() => verifyAndroidArtifacts(debug)).not.toThrow()
    expect(() => verifyAndroidArtifacts({ ...debug, signing: 'release' })).toThrow(/certificate/)
  })
})

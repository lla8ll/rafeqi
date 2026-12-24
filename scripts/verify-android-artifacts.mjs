import { readFileSync } from 'node:fs'
import { createHash, X509Certificate } from 'node:crypto'
import { pathToFileURL } from 'node:url'

const fingerprint = value => String(value).replaceAll(':', '').toLowerCase()
const validFingerprint = value => /^[a-f0-9]{64}$/.test(value)

export function validateTwaSource(manifest, assetlinks) {
  // Bubblewrap core 1.28.1 consumes appVersion; the catalog retains appVersionName.
  if (!/^\d+\.\d+\.\d+$/.test(manifest.appVersion ?? '') || manifest.appVersion !== manifest.appVersionName || !Number.isSafeInteger(manifest.appVersionCode) || manifest.appVersionCode < 1) {
    throw new Error('Invalid appVersion/appVersionName or appVersionCode')
  }
  if (!/^[a-zA-Z][\w]*(?:\.[a-zA-Z][\w]*)+$/.test(manifest.packageId ?? '')) throw new Error('Invalid Android package')
  for (const url of [manifest.fullScopeUrl, manifest.webManifestUrl]) {
    const parsed = new URL(url)
    if (parsed.protocol !== 'https:' || parsed.host !== manifest.host) throw new Error('Unexpected TWA host')
  }
  const expected = assetlinks.flatMap(link => link.relation?.includes('delegate_permission/common.handle_all_urls') && link.target?.namespace === 'android_app' && link.target.package_name === manifest.packageId ? (link.target.sha256_cert_fingerprints ?? []) : []).map(fingerprint)
  if (!expected.length || expected.some(cert => !validFingerprint(cert))) throw new Error('Missing or invalid release certificate in assetlinks')
  return expected
}

function oneCertificate(output, label) {
  const value = String(output)
  const blocks = [...value.matchAll(/-----BEGIN CERTIFICATE-----\s*([A-Za-z0-9+/=\s]+?)\s*-----END CERTIFICATE-----/g)]
  const begins = (value.match(/-----BEGIN CERTIFICATE-----/g) || []).length
  const ends = (value.match(/-----END CERTIFICATE-----/g) || []).length
  console.log(`${label} certificate PEM blocks=${blocks.length}, begins=${begins}, ends=${ends}`)
  if (!blocks.length || blocks.length !== begins || blocks.length !== ends) throw new Error(`Missing or malformed ${label} certificate PEM`)
  const certs = new Set(blocks.map(match => {
    const base64 = match[1].replace(/\s/g, '')
    const der = Buffer.from(base64, 'base64')
    if (der.toString('base64') !== base64) throw new Error(`Malformed ${label} certificate base64`)
    let cert
    try {
      cert = new X509Certificate(der)
    } catch {
      throw new Error(`Malformed ${label} certificate DER`)
    }
    if (!cert.raw.equals(der)) throw new Error(`Malformed ${label} certificate DER`)
    return createHash('sha256').update(cert.raw).digest('hex')
  }))
  console.log(`${label} distinct certificates=${certs.size}`)
  if (certs.size !== 1) throw new Error(`Ambiguous ${label} artifact certificate`)
  return [...certs][0]
}

export function verifyAndroidArtifacts({ manifest, assetlinks, badging, apkCerts, aabCerts, signing }) {
  const expected = validateTwaSource(manifest, assetlinks)
  const info = /^package:\s+name='([^']+)'\s+versionCode='([^']+)'\s+versionName='([^']+)'/m.exec(badging)
  if (!info || info[1] !== manifest.packageId || info[2] !== String(manifest.appVersionCode) || info[3] !== manifest.appVersion) throw new Error('Android package or version does not match source manifest')
  // Extract verified public X.509 certificates, not tool-specific digest labels.
  // Additional distinct certificates (including stamps or rotation) fail closed.
  const apk = oneCertificate(apkCerts, 'APK')
  const aab = oneCertificate(aabCerts, 'AAB')
  if (!['release', 'debug'].includes(signing) || apk !== aab || (signing === 'release' && !expected.includes(apk))) throw new Error('Artifact certificate does not match signing mode, APK/AAB or assetlinks')
  console.log(`Verified ${signing} artifact: ${manifest.packageId} ${manifest.appVersion} (${manifest.appVersionCode})`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [manifest, assetlinks, badging, apkCerts, aabCerts, signing] = process.argv.slice(2)
  const read = path => readFileSync(path, 'utf8')
  verifyAndroidArtifacts({ manifest: JSON.parse(read(manifest)), assetlinks: JSON.parse(read(assetlinks)), badging: read(badging), apkCerts: read(apkCerts), aabCerts: read(aabCerts), signing })
}

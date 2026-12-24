import { readFileSync } from 'node:fs'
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

function oneCertificate(text, label, candidate, pattern) {
  const lines = text.split(/\r?\n/).map(line => line.trim())
  const records = lines.filter(line => candidate.test(line))
  const parsed = records.map(line => pattern.exec(line)?.[1])
  const certs = [...new Set(parsed.filter(Boolean).map(fingerprint))]
  // Diagnostic counts and label categories only, not raw command stdout or key details.
  const numbered = records.filter(line => /^Signer #\d+\b/i.test(line)).length
  const ranged = records.filter(line => /^Signer \(minSdkVersion=/i.test(line)).length
  const shaLines = lines.filter(line => /SHA-?256/i.test(line)).length
  console.log(`${label} certificate records=${records.length}, parsed=${parsed.filter(Boolean).length}, distinct=${certs.length}, numbered=${numbered}, sdk-range=${ranged}, SHA-256 labels=${shaLines}`)
  if (records.length === 0 || parsed.some(value => !value) || certs.length !== 1 || !validFingerprint(certs[0])) throw new Error(`Missing, malformed or ambiguous ${label} artifact certificate`)
  return certs[0]
}

export function verifyAndroidArtifacts({ manifest, assetlinks, badging, apkCerts, aabCerts, signing }) {
  const expected = validateTwaSource(manifest, assetlinks)
  const info = /^package:\s+name='([^']+)'\s+versionCode='([^']+)'\s+versionName='([^']+)'/m.exec(badging)
  if (!info || info[1] !== manifest.packageId || info[2] !== String(manifest.appVersionCode) || info[3] !== manifest.appVersion) throw new Error('Android package or version does not match source manifest')
  // AOSP apksigner prints SDK ranges for v3.1 in addition to legacy numbered signer labels.
  // Source Stamp Signer and public-key digests are not app signing certificates.
  const apk = oneCertificate(apkCerts, 'APK', /^Signer\b.*\bcertificate SHA-256 digest\b/i,
    /^Signer (?:#\d+|\(minSdkVersion=\d+(?: \(dev release=true\))?,\s*maxSdkVersion=\d+\)) certificate SHA-256 digest:\s*([a-f0-9:]+)$/i)
  const aab = oneCertificate(aabCerts, 'AAB', /^SHA-?256\b/i, /^SHA-?256:\s*([a-f0-9:]+)$/i)
  if (!['release', 'debug'].includes(signing) || apk !== aab || (signing === 'release' && !expected.includes(apk))) throw new Error('Artifact certificate does not match signing mode, APK/AAB or assetlinks')
  console.log(`Verified ${signing} artifact: ${manifest.packageId} ${manifest.appVersion} (${manifest.appVersionCode})`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [manifest, assetlinks, badging, apkCerts, aabCerts, signing] = process.argv.slice(2)
  const read = path => readFileSync(path, 'utf8')
  verifyAndroidArtifacts({ manifest: JSON.parse(read(manifest)), assetlinks: JSON.parse(read(assetlinks)), badging: read(badging), apkCerts: read(apkCerts), aabCerts: read(aabCerts), signing })
}

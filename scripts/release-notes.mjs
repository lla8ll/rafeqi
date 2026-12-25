import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

// Extract one version's section from CHANGELOG.md for GitHub release notes.
// Fails closed: a malformed version, a missing section or an empty section
// is an error, so a release is never published with wrong or empty notes.
export function extractReleaseNotes(changelog, version) {
  if (!/^\d+\.\d+\.\d+$/.test(version ?? '')) {
    throw new Error(`Invalid release version: ${version}`)
  }
  const escaped = version.replaceAll('.', '\\.')
  const heading = new RegExp(`^##\\s+v?${escaped}(?:\\s|$)`, 'm')
  const match = heading.exec(changelog)
  if (!match) throw new Error(`CHANGELOG.md has no section for ${version}`)
  const rest = changelog.slice(match.index + match[0].length)
  const lineEnd = rest.indexOf('\n')
  const body = lineEnd === -1 ? '' : rest.slice(lineEnd + 1)
  const next = /^##\s/m.exec(body)
  const notes = (next ? body.slice(0, next.index) : body).trim()
  if (!notes) throw new Error(`CHANGELOG.md section for ${version} is empty`)
  return notes
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [version, changelogPath = 'CHANGELOG.md'] = process.argv.slice(2)
  const notes = extractReleaseNotes(readFileSync(changelogPath, 'utf8'), version)
  process.stdout.write(`${notes}\n`)
}
